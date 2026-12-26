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

  // The same list of real links works as a desktop navigation strip, a phone
  // disclosure and a wrapping list without scripts. Keep native hash navigation.
  const bar = document.querySelector('.bar');
  if (bar) {
    const list = bar.querySelector('ul'), links = [...list.querySelectorAll('a')];
    const toggle = document.createElement('button'), label = document.createElement('span'), current = document.createElement('span');
    const small = matchMedia('(max-width:1030px)');
    label.textContent = bar.getAttribute('aria-label');
    toggle.type = 'button';
    toggle.className = 'jump';
    toggle.setAttribute('aria-controls', list.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.append(label, current);
    list.before(toggle);
    bar.classList.add('ready');

    let open = false, frame = 0;
    const selected = () => list.querySelector('[aria-current]');
    function mark() {
      const name = selected()?.textContent || '';
      if (name !== current.textContent) current.textContent = name;
    }
    // The home page and articles already know which section is in view.
    new MutationObserver(mark).observe(list, { subtree:true, attributes:true, attributeFilter:['aria-current'] });
    mark();

    function close(restore = false) {
      if (!open) return;
      open = false;
      toggle.setAttribute('aria-expanded', 'false');
      if (restore) toggle.focus({ preventScroll:true });
    }
    function place() {
      frame = 0;
      if (!open) return;
      const box = bar.getBoundingClientRect();
      if (box.top > innerHeight - 1 || box.bottom <= 0) return close();
      const above = box.top, below = innerHeight - box.bottom;
      list.classList.toggle('above', below < Math.min(400, links.length * 48 + 32) && above > below);
      const space = list.classList.contains('above') ? above : below;
      list.style.setProperty('--room', Math.max(72, space - 20) + 'px');
    }
    function queue() {
      if (open && !frame) frame = requestAnimationFrame(place);
    }
    function focusLink(a) {
      a.focus({ preventScroll:true });
      // Keep keyboard focus in the visible part of a short landscape menu.
      if (a.offsetTop < list.scrollTop) list.scrollTop = a.offsetTop - 6;
      else if (a.offsetTop + a.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = a.offsetTop + a.offsetHeight - list.clientHeight + 6;
    }
    function show(link = selected() || links[0]) {
      if (!small.matches || !link) return;
      open = true;
      toggle.setAttribute('aria-expanded', 'true');
      place();
      focusLink(link);
    }
    toggle.addEventListener('click', () => open ? close(true) : show());
    bar.addEventListener('keydown', e => {
      if (!small.matches || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape' && open) { e.preventDefault(); close(true); return; }
      const i = links.indexOf(e.target);
      if (e.target !== toggle && i < 0) return;
      let next;
      if (e.key === 'ArrowDown') next = links[(i + 1) % links.length];
      else if (e.key === 'ArrowUp') next = links[i <= 0 ? links.length - 1 : i - 1];
      else if (e.key === 'Home') next = links[0];
      else if (e.key === 'End') next = links.at(-1);
      else return;
      e.preventDefault();
      if (open) focusLink(next); else show(next);
    });
    list.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      close();
      const section = document.getElementById(a.hash.slice(1));
      if (!section || e.detail !== 0) return;
      if (!section.hasAttribute('tabindex')) {
        section.tabIndex = -1;
        section.addEventListener('blur', () => section.removeAttribute('tabindex'), { once:true });
      }
      section.focus({ preventScroll:true });
    });
    const outside = e => {
      if (open && !list.contains(e.target) && !toggle.contains(e.target)) close();
    };
    document.addEventListener('pointerdown', outside, { passive:true });
    document.addEventListener('focusin', outside);
    addEventListener('scroll', queue, { passive:true });
    addEventListener('resize', queue);
    addEventListener('pagehide', () => close());
    small.addEventListener('change', () => {
      const focus = document.activeElement;
      close();
      if (small.matches && list.contains(focus)) toggle.focus({ preventScroll:true });
      if (!small.matches && focus === toggle) (selected() || links[0]).focus({ preventScroll:true });
    });
  }


  // Article navigation, inline on a phone and in the margin on wider screens.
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
    toc.addEventListener('keydown', e => {
      if (e.key === 'Escape' && fold.getAttribute('aria-expanded') === 'true') {
        e.preventDefault(); expand(false); fold.focus();
      }
    });
    const closeChapters = e => { if (!toc.contains(e.target)) expand(false); };
    document.addEventListener('pointerdown', closeChapters, { passive:true });
    document.addEventListener('focusin', closeChapters);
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
