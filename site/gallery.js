const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, max) => Math.max(0, Math.min(x, max));
// Not innerWidth: phones widen that while the open strip overflows the page.
const viewWidth = () => document.documentElement.clientWidth;
for (const row of document.querySelectorAll('.previews')) {
  // On a stage the pictures are already large: they open on click, centred, and step.
  const stage = 'stage' in row.dataset;
  const buttons = [...row.querySelectorAll('button')];
  const images = buttons.map(b => b.querySelector('img'));
  const frame = document.createElement('div');
  const track = document.createElement('div');
  frame.className = 'gallery-frame';
  track.className = 'gallery-track';
  row.append(frame);
  frame.append(track);
  const hint = document.createElement('span');
  hint.className = 'pin-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l-2 3v5l4 4v1H4v-1l4-4V6Z"/><path d="M12 16v6"/></svg>';
  row.append(hint);
  function showHint(e) {
    hint.style.left = (e.clientX + (e.clientX + 145 > viewWidth() ? -136 : 16)) + 'px';
    hint.style.top = (e.clientY + (e.clientY + 51 > innerHeight ? -38 : 17)) + 'px';
    hint.classList.add('visible');
  }
  track.append(...buttons);
  const counter = document.createElement('span');
  counter.className = 'gallery-counter';
  if (buttons.length > 1) row.append(counter);
  let touch = null, ignoreClickUntil = 0, mobile = false;
  let open = false, pinned = false, overflow = 0, current = 0, pan = 0;
  let anchorX, anchorPan, leftReach, rightReach, startOffset = 0;
  function focus(index) {
    current = index;
    counter.textContent = (index + 1) + ' / ' + buttons.length;
    buttons.forEach((b,i) => b.classList.toggle('focused', i === index));
  }
  let freeSpace = 0, counterCenter = 0;
  function slide(x) {
    pan = clamp(x, overflow);
    const shift = startOffset - pan;
    track.style.transform = 'translateX(' + shift + 'px)';
    if (freeSpace) counter.style.left = counterCenter + shift + 'px';
  }
  function layout(index, pointerX) {
    const r = row.getBoundingClientRect();
    const h = Math.min(innerHeight * .74, 640);
    const limit = Math.min(viewWidth() - 32, 850);
    const gap = 12;
    let total = 0, tallest = 0;
    images.forEach((img,i) => {
      const ratio = img.naturalWidth / img.naturalHeight || buttons[i].offsetWidth / 104 || .5;
      const w = Math.min(h * ratio, limit, img.naturalWidth || limit);
      buttons[i].style.width = w + 'px';
      buttons[i].style.height = w / ratio + 'px';
      tallest = Math.max(tallest, w / ratio);
      total += w + (i ? gap : 0);
    });
    // Keep the original thumbnail under the pointer, even at either end.
    const b = buttons[index];
    const center = b.offsetLeft + b.offsetWidth / 2;
    // Keep the gallery clear of browser sidebars. Give the strip room to
    // move in either direction even when all the screenshots fit.
    const mouse = pointerX != null && buttons.length > 1 && matchMedia('(hover: hover)').matches;
    const inset = mouse ? Math.min(viewWidth() * .09, 128, pointerX - 12, viewWidth() - pointerX - 12) : 16;
    // The clip boundary is the available viewport, not the moving strip.
    const fits = !mobile && total <= viewWidth() - 32;
    const width = fits ? viewWidth() - 32 : Math.min(total, viewWidth() - 2 * inset);
    const origin = pointerX ?? r.left + r.width / 2;
    const desired = origin - (mouse || pointerX == null ? width / 2 : center);
    const left = fits ? 16 : inset + clamp(desired - inset, viewWidth() - width - 2 * inset);
    const top = 12 + clamp(r.top + r.height / 2 - tallest / 2 - 12, innerHeight - tallest - 24);
    Object.assign(frame.style,{width:width+'px',left:left-r.left+'px',top:top-r.top+'px'});
    counter.style.left = left - r.left + width/2 + 'px';
    counter.style.top = Math.min(top + tallest + 6, innerHeight - 26) - r.top + 'px';
    overflow = total - width;
    anchorX = clamp((pointerX ?? left+width/2) - left, width);
    // Map a short mouse sweep to the centers of the two end images.
    const first = buttons[0].offsetWidth / 2;
    const last = buttons.at(-1).offsetWidth / 2;
    const travel = (space, count, half) => mouse
      ? Math.min(count * 112, Math.max(space * .48, space - half - 12))
      : Math.max(0, space - 48);
    leftReach = travel(anchorX, index, first);
    rightReach = travel(width - anchorX, buttons.length - index - 1, last);
    freeSpace = fits ? width - total : 0;
    if (fits) {
      // Slide within the spare space, keeping both ends fully visible.
      counterCenter = left - r.left + total/2;
      const initial = clamp(anchorX - center, freeSpace);
      startOffset = mouse ? Math.max(initial, clamp(anchorX - leftReach - first, freeSpace)) : initial;
      const end = mouse ? Math.min(initial, clamp(anchorX + rightReach - total + last, freeSpace)) : initial;
      overflow = startOffset - end;
      anchorPan = startOffset - initial;
      slide(anchorPan);
      focus(index);
      return;
    }
    const before = mobile ? width/2 - first : Math.max(0, anchorX - center, mouse ? anchorX - leftReach - first : 0);
    const after = mobile ? width/2 - last : Math.max(0, center - anchorX - overflow, mouse ? width - anchorX - rightReach - last : 0);
    // Pan beyond the ends without adding empty space to the painted track.
    startOffset = before;
    overflow += before + after;
    anchorPan = clamp(center + before - anchorX, overflow);
    slide(anchorPan);
    focus(index);
  }
  function expand(index, x) {
    if (open) return;
    const rects = images.map(img => img.getBoundingClientRect());
    row.style.height = row.offsetHeight+'px';
    open = true;
    row.classList.add('expanded');
    buttons.forEach(b => b.setAttribute('aria-expanded','true'));
    layout(index,x);
    if (!reduced.matches) images.forEach((img,i) => {
      const a = rects[i], b = img.getBoundingClientRect();
      if (!b.width || !a.width) return;
      const dx = a.left+a.width/2-b.left-b.width/2;
      const dy = a.top+a.height/2-b.top-b.height/2;
      img.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+a.width/b.width+')'},
        {transform:getComputedStyle(img).transform}], {duration:260,easing:'cubic-bezier(.2,.75,.25,1)'});
    });
    requestAnimationFrame(() => { if (open) row.classList.add('ready'); });
  }
  function close() {
    if (!open) return;
    const from = images.map(img => img.getBoundingClientRect());
    touch = null;
    open = pinned = mobile = false;
    hint.classList.remove('visible');
    row.classList.remove('expanded','ready','pinned','dragging');
    for (const el of [frame,track,row,...buttons]) el.removeAttribute('style');
    buttons.forEach(b => { b.classList.remove('focused'); b.setAttribute('aria-expanded','false'); });
    images.forEach(img => img.getAnimations().forEach(a=>a.cancel()));
    if (!reduced.matches) images.forEach((img,i) => {
      const a = from[i], b = img.getBoundingClientRect();
      if (!b.width || !a.width) return;
      const dx = a.left+a.width/2-b.left-b.width/2;
      const dy = a.top+a.height/2-b.top-b.height/2;
      img.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+a.width/b.width+')'},
        {transform:'none'}], {duration:210,easing:'cubic-bezier(.22,.7,.32,1)'});
    });
  }
  buttons.forEach((button,i) => {
    button.onpointerenter = e => {
      if (!open && e.pointerType === 'mouse' && !stage) {
        expand(i,e.clientX);
        showHint(e);
      }
    };
    button.onfocus = () => {
      if (open && button.matches(':focus-visible')) layout(i);
    };
    button.onclick = e => {
      if (performance.now() < ignoreClickUntil) return;
      if (pinned) return stage && i !== current ? snap(i) : close();
      mobile = stage || e.pointerType === 'touch' || matchMedia('(hover: none)').matches;
      expand(i,!mobile && e.detail ? e.clientX : undefined);
      pinned = true;
      row.classList.add('pinned');
    };
    images[i].draggable = false;
  });
  frame.onpointermove = e => {
    if (!open || stage || e.pointerType !== 'mouse') return;
    showHint(e);
    const r = frame.getBoundingClientRect();
    const x = clamp(e.clientX-r.left,r.width);
    if (overflow) {
      const dx = x - anchorX;
      if (dx < 0) slide(anchorPan * (1 - clamp(-dx / Math.max(1, leftReach), 1)));
      else slide(anchorPan + (overflow - anchorPan) * clamp(dx / Math.max(1, rightReach), 1));
    }
    const i = buttons.findIndex(b=>x+pan-startOffset < b.offsetLeft+b.offsetWidth+6);
    focus(i<0 ? buttons.length-1 : i);
  };
  frame.onpointerleave = e => {
    hint.classList.remove('visible');
    if (e.pointerType === 'mouse' && !pinned) close();
  };
  // Large pictures open over a full-window backdrop; a click on it closes.
  row.addEventListener('click', e => { if (open && e.target === row) close(); });
  track.onclick = e => {
    if (open && e.target === track) buttons[current].click();
  };
  function snap(index) {
    const b = buttons[index];
    focus(index);
    slide(startOffset + b.offsetLeft + b.offsetWidth/2 - frame.clientWidth/2);
  }
  frame.addEventListener('touchstart', e => {
    if (!open || buttons.length < 2 || e.touches.length !== 1) return;
    const point = e.touches[0];
    touch = {x:point.clientX, y:point.clientY, pan, dx:0};
  }, {passive:true});
  frame.addEventListener('touchmove', e => {
    if (!touch || e.touches.length !== 1) return;
    const point = e.touches[0], dx = point.clientX - touch.x;
    if (!touch.dx && Math.abs(dx) < 8) return;
    if (!touch.dx && Math.abs(point.clientY - touch.y) > Math.abs(dx)) return;
    touch.dx = dx || .01;
    row.classList.add('dragging');
    slide(touch.pan - dx);
  }, {passive:true});
  function finishSwipe(e) {
    if (!touch) return;
    const dx = touch.dx;
    touch = null;
    row.classList.remove('dragging');
    if (!dx) return;
    ignoreClickUntil = performance.now() + 300;
    const step = e.type === 'touchend' && Math.abs(dx) > 34 ? -Math.sign(dx) : 0;
    snap(clamp(current + step, buttons.length - 1));
  }
  frame.addEventListener('touchend', finishSwipe);
  frame.addEventListener('touchcancel', finishSwipe);
  window.addEventListener('resize',()=>{if(open) layout(current);});
  document.addEventListener('keydown',e=>{
    if (e.key === 'Escape') close();
    const step = {ArrowLeft:-1, ArrowRight:1}[e.key];
    if (open && stage && step) { e.preventDefault(); snap(clamp(current + step, buttons.length - 1)); }
  });
}
