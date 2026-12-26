// Only the open search panel needs the local topic list. No visitor queries leave the page.
(() => {
  const find = document.querySelector('#finder');
  const opens = document.querySelectorAll('.find-open');
  const input = find.querySelector('input');
  const list = find.querySelector('.matches');
  const count = find.querySelector('.find-count');
  const uk = document.documentElement.lang === 'uk';
  const say = (en, ua) => uk ? ua : en;
  const words = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const ignore = new Set('a an i the my why is do in how does to of you can wont cant not dont doesnt problem stuck unable failed fail broken with at it on and for'.split(' '));
  const normalize = s => words(s).replace(/\btake off\b/g,'takeoff').replace(/\brth\b/g, 'return home')
    .replace(/\b(rc n1|rcn 1)\b/g, 'rcn1').replace(/\btakeoff button\b/g, 'takeoff').replace(/\bremote control(ler)?\b/g,'remote');
  let index, loading;
  const pendingKeys = [];
  function render() {
    if (!index) return;
    const query = normalize(input.value);
    const troubleshooting = /\b(wont|cant|not|doesnt|problem|stuck|unable|failed|fail|broken)\b/.test(query);
    const terms = query.split(' ').filter(t => t && !ignore.has(t));
    if (query && !terms.length) terms.push(query);
    const found = query ? index.map(item => {
      let rank = item.name === query ? 60 : item.name.startsWith(query) ? 30 : item.name.includes(query) ? 15 : 0;
      for (const term of terms) {
        if (item.name.includes(term)) rank += 8;
        else if (item.type.split(' ').includes(term)) rank += 5;
        else if (item.info.includes(term)) rank += 1;
        else return null;
      }
      if (troubleshooting && item.type === 'faq') rank += 20;
      if (item.type === query) rank += 24;
      return { ...item, rank };
    }).filter(Boolean).sort((a, b) => b.rank - a.rank) : index.slice(0, 5);
    list.replaceChildren();
    count.textContent = !query ? say('Quick links', 'Швидкі посилання') : !found.length ?
      say('No matches. Try “takeoff”, “controls” or “lesson 2”.', 'Нічого не знайдено. Спробуйте “takeoff” або “lesson 2”.') :
      say(found.length === 1 ? '1 result' : found.length + ' results', 'Результатів — ' + found.length);
    for (const hit of found) {
      const li = document.createElement('li'), a = document.createElement('a'), label = document.createElement('span'), kind = document.createElement('small');
      a.href = find.dataset.base + hit.path;
      label.textContent = hit.title;
      kind.textContent = hit.group;
      a.append(label, kind);
      li.append(a);
      list.append(li);
    }
    list.scrollTop = 0;
  }
  async function loadTopics() {
    const response = await fetch(find.dataset.src);
    if (!response.ok) throw Error();
    return (await response.json()).map(([path, title, group, text]) => ({
      path, title, group, name:normalize(title), type:normalize(group), info:normalize(text)
    }));
  }
  function navigate(key) {
    const links = [...list.querySelectorAll('a')], focused = document.activeElement;
    if (key === 'Enter') {
      (focused === input ? links[0] : links.find(a => a === focused))?.click();
      return;
    }
    const next = focused === input && key === 'ArrowUp' ? links.length-1 : links.indexOf(focused) + (key === 'ArrowDown' ? 1 : -1);
    (links[next] || input).focus();
  }
  async function search() {
    if (find.open) return;
    input.value = '';
    pendingKeys.length = 0;
    find.showModal();
    input.focus({ preventScroll:true });
    if (!index) {
      count.textContent = say('Loading topics…', 'Завантаження…');
      try {
        const topics = await (loading ||= loadTopics());
        // Closing and reopening quickly should not replace the results twice.
        if (index || !find.open) return;
        index = topics;
      } catch {
        loading = null;
        count.textContent = say('Search is unavailable. Reopen search to try again.', 'Пошук недоступний. Спробуйте ще раз.');
        return;
      }
    }
    render();
    for (const key of pendingKeys.splice(0)) {
      if (!find.open) break;
      navigate(key);
    }
  }
  for (const opener of opens) opener.addEventListener('click', search);
  input.addEventListener('input', () => { pendingKeys.length = 0; render(); });
  input.addEventListener('blur', () => { pendingKeys.length = 0; });
  find.addEventListener('click', e => {
    if (e.target === find || e.target.closest('a')) find.close();
  });
  find.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      find.close();
    } else if ((e.key === 'Enter' && e.target === input) || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      // The user may type faster than the first request for the index.
      if (index) navigate(e.key);
      else if (loading && e.target === input && !e.repeat) pendingKeys.push(e.key);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,[contenteditable],dialog,[role=application]')) return;
    e.preventDefault(); search();
  });

  // A search link may point at a collapsed answer, including one on the current page.
  function revealAnswer() {
    const answer = document.getElementById(location.hash.slice(1));
    if (answer?.matches('.qa details')) {
      answer.open = true;
      requestAnimationFrame(() => answer.scrollIntoView({ block:'start' }));
    }
  }
  addEventListener('hashchange', revealAnswer);
  addEventListener('pageshow', revealAnswer);
  document.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (location.hash && a?.href === location.href) revealAnswer();
  });

  // A narrow screen gets a compact, native table of contents. Follow the current chapter on wider screens.
  const toc = document.querySelector('.toc');
  if (toc) {
    const links = [...toc.querySelectorAll('a')].map(a => [a,document.getElementById(a.hash.slice(1))]).filter(pair => pair[1]);
    const fold = document.createElement('button');
    fold.type = 'button'; fold.className = 'toc-toggle';
    fold.textContent = say('On this page', 'На цій сторінці');
    const menu = toc.querySelector('ol,ul');
    menu.id = menu.id || 'chapters';
    fold.setAttribute('aria-controls', menu.id);
    const expand = on => { fold.setAttribute('aria-expanded', String(on)); };
    expand(false);
    fold.onclick = () => expand(fold.getAttribute('aria-expanded') === 'false');
    toc.prepend(fold);
    toc.addEventListener('click', e => { if (e.target.closest('a')) expand(false); });
    let pending = false, active;
    const update = () => {
      pending = false;
      const at = links.filter(([, node]) => node.getBoundingClientRect().top < Math.min(180,innerHeight * .35)).at(-1);
      if (at === active) return;
      active?.[0].removeAttribute('aria-current');
      if (at) at[0].setAttribute('aria-current','location');
      active = at;
    };
    const queue = () => { if (!pending) { pending = true; requestAnimationFrame(update); } };
    addEventListener('scroll', queue, { passive:true }); addEventListener('resize', queue); update();
  }

  const compact = matchMedia('(max-width:650px)');
  function foldFooter() {
    for (const section of document.querySelectorAll('.foot-links')) {
      const heading = section.querySelector('h2');
      const text = heading.textContent;
      if (!compact.matches) { heading.textContent = text; continue; }
      const control = document.createElement('button');
      control.type = 'button'; control.textContent = text;
      control.setAttribute('aria-controls', section.querySelector('ul').id);
      control.setAttribute('aria-expanded','false');
      control.onclick = () => control.setAttribute('aria-expanded', String(control.getAttribute('aria-expanded') !== 'true'));
      heading.replaceChildren(control);
    }
  }
  compact.addEventListener('change', foldFooter);
  foldFooter();
})();
