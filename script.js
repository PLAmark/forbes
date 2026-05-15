(function () {
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
    document.documentElement.style.setProperty('--tg-bg', tg.themeParams?.bg_color || '#0b0c0f');
    document.documentElement.style.setProperty('--tg-text', tg.themeParams?.text_color || '#f2efe8');
  }

  const sellers = (window.SELLERS || []).map((seller) => ({
    ...seller,
    score: calculateScore(seller)
  }));

  const state = {
    query: '',
    project: 'Все',
    sort: 'score',
    dark: true
  };

  const rankList = document.querySelector('#rankList');
  const emptyState = document.querySelector('#emptyState');
  const searchInput = document.querySelector('#searchInput');
  const sortSelect = document.querySelector('#sortSelect');
  const projectFilters = document.querySelector('#projectFilters');
  const heroStats = document.querySelector('#heroStats');
  const sourceGrid = document.querySelector('#sourceGrid');
  const template = document.querySelector('#sellerTemplate');
  const themeToggle = document.querySelector('#themeToggle');

  init();

  function init() {
    renderStats();
    renderFilters();
    renderSources();
    renderList();

    searchInput.addEventListener('input', (event) => {
      state.query = event.target.value.trim().toLowerCase();
      renderList();
    });

    sortSelect.addEventListener('change', (event) => {
      state.sort = event.target.value;
      renderList();
    });

    themeToggle.addEventListener('click', () => {
      state.dark = !state.dark;
      document.body.classList.toggle('light', !state.dark);
      themeToggle.textContent = state.dark ? '◐' : '●';
    });
  }

  function calculateScore(seller) {
    const reviewScore = Math.log10((seller.reviews || 0) + 1) * 22;
    const subscriberScore = Math.log10((seller.subscribers || 0) + 1) * 12;
    const ratingScore = seller.rating ? seller.rating * 12 : 18;
    const projectScore = Math.min((seller.projects?.length || 1) * 4, 24);
    const ageScore = getAgeScore(seller.since);
    const priceScore = seller.minPrice ? Math.max(0, 18 - Math.min(seller.minPrice / 5, 18)) : 8;
    const raw = reviewScore + subscriberScore + ratingScore + projectScore + ageScore + priceScore;
    return Math.round(Math.min(raw, 100));
  }

  function getAgeScore(since) {
    if (!since) return 6;
    const year = Number(String(since).slice(0, 4));
    if (!year || Number.isNaN(year)) return 6;
    const years = Math.max(0, new Date().getFullYear() - year);
    return Math.min(18, 6 + years * 3);
  }

  function renderStats() {
    const projects = new Set(sellers.flatMap((seller) => seller.projects));
    const reviews = sellers.reduce((sum, seller) => sum + (seller.reviews || 0), 0);
    const maxScore = Math.max(...sellers.map((seller) => seller.score));
    const cards = [
      ['продавцов', sellers.length],
      ['проектов', projects.size],
      ['публичных отзывов', formatNumber(reviews)],
      ['топ индекс', maxScore]
    ];
    heroStats.innerHTML = cards.map(([label, value]) => `
      <div class="stat-card">
        <strong>${value}</strong>
        <span>${label}</span>
      </div>
    `).join('');
  }

  function renderFilters() {
    const projects = ['Все', ...Array.from(new Set(sellers.flatMap((seller) => seller.projects))).sort((a, b) => a.localeCompare(b, 'ru'))];
    projectFilters.innerHTML = '';
    projects.forEach((project) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.textContent = project;
      button.dataset.active = project === state.project;
      button.addEventListener('click', () => {
        state.project = project;
        [...projectFilters.children].forEach((child) => child.dataset.active = String(child.textContent === project));
        renderList();
      });
      projectFilters.append(button);
    });
  }

  function renderSources() {
    sourceGrid.innerHTML = (window.MARKET_SOURCES || []).map((source) => `
      <a href="${escapeAttr(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}</a>
    `).join('');
  }

  function renderList() {
    const visible = sellers
      .filter(matchesProject)
      .filter(matchesQuery)
      .sort(sortSellers);

    rankList.innerHTML = '';
    visible.forEach((seller, index) => rankList.append(renderSeller(seller, index + 1)));
    emptyState.hidden = visible.length > 0;
  }

  function matchesProject(seller) {
    return state.project === 'Все' || seller.projects.includes(state.project);
  }

  function matchesQuery(seller) {
    if (!state.query) return true;
    const haystack = [
      seller.name,
      seller.platform,
      seller.description,
      seller.projects.join(' '),
      seller.tags.join(' ')
    ].join(' ').toLowerCase();
    return haystack.includes(state.query);
  }

  function sortSellers(a, b) {
    switch (state.sort) {
      case 'reviews': return (b.reviews || 0) - (a.reviews || 0);
      case 'rating': return (b.rating || 0) - (a.rating || 0) || b.score - a.score;
      case 'price': return (a.minPrice || 999999) - (b.minPrice || 999999);
      case 'name': return a.name.localeCompare(b.name, 'ru');
      case 'score':
      default: return b.score - a.score;
    }
  }

  function renderSeller(seller, rank) {
    const node = template.content.cloneNode(true);
    node.querySelector('.seller-card__rank').textContent = String(rank).padStart(2, '0');
    const avatar = node.querySelector('.avatar');
    avatar.textContent = seller.avatarText || seller.name.slice(0, 2).toUpperCase();
    avatar.style.setProperty('--avatar-seed', String(rank));
    node.querySelector('.seller-card__project').textContent = seller.projects.join(' / ');
    node.querySelector('.seller-card__name').textContent = seller.name;
    node.querySelector('.wealth-badge strong').textContent = `${seller.score}/100`;
    node.querySelector('.seller-card__desc').textContent = seller.description;

    const meta = [
      ['Площадка', seller.platform],
      ['Отзывы', seller.reviews ? formatNumber(seller.reviews) : 'нет данных'],
      ['Рейтинг', seller.rating ? `${seller.rating.toFixed(1)}/5` : 'нет данных'],
      ['С', seller.since || 'нет данных'],
      ['Цена', seller.minPrice ? `${seller.minPrice} ₽` : 'нет данных']
    ];
    node.querySelector('.seller-card__meta').innerHTML = meta.map(([label, value]) => `
      <span><small>${label}</small>${value}</span>
    `).join('');

    node.querySelector('.seller-card__tags').innerHTML = seller.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join('');
    const link = node.querySelector('.source-link');
    link.href = seller.source;
    link.textContent = seller.sourceLabel || 'Источник';
    node.querySelector('.confidence').textContent = seller.confidence;
    return node;
  }

  function formatNumber(number) {
    return new Intl.NumberFormat('ru-RU').format(number);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[char]));
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, '&#96;');
  }
})();
