(() => {
  const header = document.getElementById('site-header');
  const progress = document.getElementById('scroll-progress');
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  const floatCta = document.getElementById('float-cta');

  const onScroll = () => {
    const y = window.scrollY || document.documentElement.scrollTop;
    if (header) header.classList.toggle('is-scrolled', y > 24);
    const height = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.width = `${height > 0 ? Math.min(100, (y / height) * 100) : 0}%`;
    if (floatCta) {
      const show = y > 640 && window.matchMedia('(max-width: 700px)').matches;
      floatCta.classList.toggle('is-visible', show);
    }
  };

  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  const closeMenu = () => {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Открыть меню');
    nav.classList.remove('is-open');
    document.body.classList.remove('menu-open');
  };

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      nav.classList.toggle('is-open', !open);
      document.body.classList.toggle('menu-open', !open);
    });
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  const liveOnline = document.getElementById('live-online');
  const liveUnit = document.getElementById('live-unit');
  const liveNote = document.getElementById('live-note');
  const livePeak = document.getElementById('live-peak');
  const liveGrid = document.getElementById('live-chart-grid');
  const liveSeries = document.getElementById('live-chart-series');
  const liveSvg = document.getElementById('live-chart-svg');
  const liveYPeak = document.getElementById('live-y-peak');
  const liveTotal = document.getElementById('live-total');
  const liveUpdated = document.getElementById('live-updated');
  const liveAxis = document.getElementById('live-chart-axis');
  const liveTooltip = document.getElementById('live-chart-tooltip');

  if (
    liveOnline &&
    liveUnit &&
    liveNote &&
    livePeak &&
    liveGrid &&
    liveSeries &&
    liveSvg &&
    liveYPeak &&
    liveTotal &&
    liveUpdated &&
    liveAxis &&
    liveTooltip
  ) {
    const STATS_URL = 'https://egerlabs.ru/apps/griazemes/api/stats.php';
    const REFRESH_MS = 30000;
    const SLOT_SECONDS = 1800;
    const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
    let liveTimer;
    let liveAlive = true;
    let liveSeriesData = [];
    let liveScale = 1;
    let liveLastData = null;
    let liveGeom = null;

    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    const formatTime = (timestamp) =>
      timestamp ? timeFormatter.format(new Date(Number(timestamp) * 1000)) : '—';

    const hideTooltip = () => {
      liveTooltip.hidden = true;
      liveTooltip.classList.remove('is-below');
      const hover = liveSeries.querySelector('.live-chart__hover');
      if (hover) hover.classList.remove('is-visible');
    };

    const showTooltip = (event) => {
      if (!liveSeriesData.length || !liveGeom) return;
      const rect = liveSvg.getBoundingClientRect();
      if (!rect.width) return;
      const x = ((event.clientX - rect.left) / rect.width) * liveGeom.width;
      const index = clamp(
        Math.floor((x - liveGeom.left) / liveGeom.slot),
        0,
        liveSeriesData.length - 1,
      );
      const point = liveSeriesData[index];
      if (!point) return;
      const [px, py] = liveGeom.points[index];
      const value = Number(point.n) || 0;
      liveTooltip.hidden = false;
      liveTooltip.textContent = `${formatTime(point.t)}–${formatTime(Number(point.t) + SLOT_SECONDS)} · ${value} в грязи`;
      liveTooltip.style.left = `${clamp((px / liveGeom.width) * 100, 8, 92)}%`;
      liveTooltip.style.top = `${(py / liveGeom.height) * 100}%`;
      liveTooltip.classList.toggle('is-below', py < 54);
      const hover = liveSeries.querySelector('.live-chart__hover');
      if (hover) {
        hover.classList.add('is-visible');
        const line = hover.querySelector('.live-chart__hover-line');
        const dot = hover.querySelector('.live-chart__hover-dot');
        if (line) {
          line.setAttribute('x1', px.toFixed(2));
          line.setAttribute('x2', px.toFixed(2));
        }
        if (dot) {
          dot.setAttribute('cx', px.toFixed(2));
          dot.setAttribute('cy', py.toFixed(2));
        }
      }
    };

    const renderAxis = (series) => {
      liveAxis.innerHTML = '';
      if (!series.length) return;
      const firstT = Number(series[0].t);
      const lastT = Number(series[series.length - 1].t) + SLOT_SECONDS;
      const span = Math.max(SLOT_SECONDS, lastT - firstT);
      const hours = span / 3600;
      const step = hours <= 3 ? 1 : hours <= 7 ? 2 : hours <= 13 ? 3 : 6;
      const addLabel = (text, position, edge) => {
        const label = document.createElement('span');
        label.textContent = text;
        label.style.left = `${position}%`;
        if (edge) label.className = edge;
        liveAxis.appendChild(label);
      };
      for (let offset = 0; offset * 3600 <= span - step * 1800; offset += step) {
        addLabel(
          formatTime(firstT + offset * 3600),
          ((offset * 3600) / span) * 100,
          offset === 0 ? 'is-start' : '',
        );
      }
      addLabel('сейчас', 100, 'is-end');
    };

    const smoothPath = (points) => {
      const count = points.length;
      if (count === 1) {
        const [x, y] = points[0];
        return `M ${x.toFixed(2)} ${y.toFixed(2)} L ${x.toFixed(2)} ${y.toFixed(2)}`;
      }
      const dx = [];
      const slopes = [];
      for (let i = 0; i < count - 1; i += 1) {
        dx[i] = points[i + 1][0] - points[i][0];
        slopes[i] = dx[i] === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx[i];
      }
      const tangents = new Array(count).fill(0);
      tangents[0] = slopes[0];
      tangents[count - 1] = slopes[count - 2];
      for (let i = 1; i < count - 1; i += 1) {
        if (slopes[i - 1] * slopes[i] <= 0) {
          tangents[i] = 0;
        } else {
          const a = slopes[i - 1];
          const b = slopes[i];
          tangents[i] = (2 * a * b) / (a + b);
        }
      }
      for (let i = 0; i < count - 1; i += 1) {
        if (slopes[i] === 0) {
          tangents[i] = 0;
          tangents[i + 1] = 0;
          continue;
        }
        const a = tangents[i] / slopes[i];
        const b = tangents[i + 1] / slopes[i];
        const norm = Math.hypot(a, b);
        if (norm > 3) {
          tangents[i] = (3 * slopes[i] * a) / norm;
          tangents[i + 1] = (3 * slopes[i] * b) / norm;
        }
      }
      let path = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
      for (let i = 0; i < count - 1; i += 1) {
        const h = dx[i];
        const c1x = points[i][0] + h / 3;
        const c1y = points[i][1] + (tangents[i] * h) / 3;
        const c2x = points[i + 1][0] - h / 3;
        const c2y = points[i + 1][1] - (tangents[i + 1] * h) / 3;
        path +=
          ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)},` +
          ` ${c2x.toFixed(2)} ${c2y.toFixed(2)},` +
          ` ${points[i + 1][0].toFixed(2)} ${points[i + 1][1].toFixed(2)}`;
      }
      return path;
    };

    const drawLiveChart = () => {
      const series = liveSeriesData;
      const width = Math.max(240, Math.round(liveSvg.clientWidth) || 640);
      const height = Math.max(140, Math.round(liveSvg.clientHeight) || 190);
      liveSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      const left = 5;
      const right = 5;
      const top = 16;
      const bottom = height - 10;
      const plotWidth = width - left - right;
      const range = bottom - top;

      const levels = [0, 0.25, 0.5, 0.75, 1];
      liveGrid.innerHTML = levels
        .map((level) => {
          const y = bottom - range * level;
          return `<line class="live-chart__grid${level === 0 ? ' is-base' : ''}" x1="${left}" y1="${y.toFixed(1)}" x2="${width - right}" y2="${y.toFixed(1)}"/>`;
        })
        .join('');

      if (!series.length) {
        liveSeries.innerHTML = '';
        liveGeom = null;
        return;
      }

      const values = series.map((point) => Number(point.n) || 0);
      const count = series.length;
      const slot = plotWidth / count;
      const points = values.map((value, index) => [
        left + slot * (index + 0.5),
        bottom - (value / liveScale) * range,
      ]);
      liveGeom = { width, height, left, slot, points };

      const peak = Math.max(...values);
      const peakIndex = peak > 0 ? values.indexOf(peak) : -1;
      const single = count === 1;
      const linePath = single
        ? `M ${left.toFixed(2)} ${points[0][1].toFixed(2)} L ${(left + plotWidth).toFixed(2)} ${points[0][1].toFixed(2)}`
        : smoothPath(points);
      const firstX = single ? left : points[0][0];
      const lastX = single ? left + plotWidth : points[points.length - 1][0];
      const areaPath =
        `${linePath} L ${lastX.toFixed(2)} ${bottom.toFixed(2)}` +
        ` L ${firstX.toFixed(2)} ${bottom.toFixed(2)} Z`;

      const nonzero = values.filter((value) => value > 0).length;
      const dots =
        nonzero > 0 && nonzero <= 14
          ? points
              .map(([x, y], index) =>
                values[index] > 0
                  ? `<circle class="live-chart__dot" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="2.4"/>`
                  : '',
              )
              .join('')
          : '';

      const peakMarker =
        peakIndex >= 0 && peakIndex !== count - 1
          ? `<line class="live-chart__peak-line" x1="${points[peakIndex][0].toFixed(2)}" y1="${points[peakIndex][1].toFixed(2)}" x2="${points[peakIndex][0].toFixed(2)}" y2="${bottom.toFixed(2)}"/>` +
            `<circle class="live-chart__peak-halo" cx="${points[peakIndex][0].toFixed(2)}" cy="${points[peakIndex][1].toFixed(2)}" r="7.5"/>` +
            `<circle class="live-chart__peak-dot" cx="${points[peakIndex][0].toFixed(2)}" cy="${points[peakIndex][1].toFixed(2)}" r="3.2"/>`
          : '';

      const last = points[points.length - 1];
      const hits = points
        .map(
          ([], index) =>
            `<rect class="live-chart__hit" data-index="${index}" x="${(left + slot * index).toFixed(2)}" y="0" width="${slot.toFixed(2)}" height="${height}"/>`,
        )
        .join('');

      liveSeries.innerHTML =
        `<path class="live-chart__area" d="${areaPath}" fill="url(#live-fill)"/>` +
        `<path class="live-chart__line-glow" d="${linePath}"/>` +
        `<path class="live-chart__line" d="${linePath}"/>` +
        dots +
        peakMarker +
        `<circle class="live-chart__current-halo" cx="${last[0].toFixed(2)}" cy="${last[1].toFixed(2)}" r="8.5"/>` +
        `<circle class="live-chart__current" cx="${last[0].toFixed(2)}" cy="${last[1].toFixed(2)}" r="3.4"/>` +
        `<g class="live-chart__hover"><line class="live-chart__hover-line" y1="0" y2="${bottom.toFixed(2)}"/><circle class="live-chart__hover-dot" r="3.4"/></g>` +
        hits;
    };

    const renderLiveChart = (data) => {
      liveLastData = data;
      const dayStart = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000);
      const series = (Array.isArray(data.series) ? data.series : []).filter(
        (point) => Number(point.t) >= dayStart,
      );
      liveSeriesData = series;
      const values = series.map((point) => Number(point.n) || 0);
      const peak = values.reduce((max, value) => Math.max(max, value), 0);
      const dayTotal = Number.isFinite(Number(data.total)) ? Number(data.total) : null;
      liveScale = Math.max(1, peak);

      livePeak.textContent = peak > 0 ? `пик ${peak}` : 'пока тихо';
      liveYPeak.textContent = peak > 0 ? String(peak) : '—';
      liveTotal.textContent = dayTotal == null ? '—' : String(dayTotal);
      liveUpdated.textContent = formatTime(data.updatedAt || series[series.length - 1]?.t);

      renderAxis(series);
      hideTooltip();
      liveSvg.setAttribute(
        'aria-label',
        `Онлайн за сегодня. Пик ${peak}, всего за сегодня ${dayTotal == null ? '—' : dayTotal}.`,
      );
      drawLiveChart();

      liveSvg.onpointermove = showTooltip;
      liveSvg.onpointerdown = showTooltip;
      liveSvg.onpointerleave = hideTooltip;
    };

    const loadLiveStats = async () => {
      try {
        const dayStart = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000);
        const response = await fetch(`${STATS_URL}?from=${dayStart}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!data || !data.ok || !Array.isArray(data.series)) throw new Error('bad stats');
        if (!liveAlive) return;
        const online = Number(data.online);
        liveOnline.textContent = Number.isFinite(online) ? String(online) : '—';
        liveUnit.textContent = 'в грязи';
        liveNote.textContent =
          'Считаем анонимно: без координат, имён и рекламы. Обновляется каждые 30 секунд.';
        renderLiveChart(data);
      } catch {
        if (liveAlive) {
          liveNote.textContent = 'Счётчик временно недоступен. Попробуй обновить страницу.';
        }
      }
      if (liveAlive) liveTimer = window.setTimeout(loadLiveStats, REFRESH_MS);
    };

    if ('ResizeObserver' in window) {
      let resizeFrame = 0;
      const resizeObserver = new ResizeObserver(() => {
        window.cancelAnimationFrame(resizeFrame);
        resizeFrame = window.requestAnimationFrame(() => {
          if (liveLastData) drawLiveChart();
        });
      });
      resizeObserver.observe(liveSvg);
    }

    loadLiveStats();
  }
})();
