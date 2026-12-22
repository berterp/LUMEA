(() => {
  'use strict';

  const PRICE = 38000;
  const MAX_QTY = 10;
  const MOTION = '(prefers-reduced-motion: no-preference)';

  const root = document.getElementById('app');
  const $ = (q) => root.querySelector(q);
  const $$ = (q) => Array.from(root.querySelectorAll(q));

  const hero = $('.hero');
  const himg = $('.himg');
  const hcopy = $('.hcopy');
  const hdr = $('.hdr');
  const bar = $('.bar');
  const noticeEl = document.getElementById('notice');
  const cartEl = $('[data-bind="cart"]');
  const qtyEl = $('[data-bind="qty"]');
  const totalEl = $('[data-bind="total"]');

  // GSAP을 불러오지 못하면 효과 없이 일반 페이지로 동작합니다.
  const hasGsap = Boolean(window.gsap && window.ScrollTrigger && window.ScrollSmoother);
  const canMove = () => hasGsap && window.matchMedia(MOTION).matches;

  /* ---------- 수량, 장바구니, 알림 ---------- */

  let qty = 1;
  let cart = 0;
  let noticeTimer = 0;
  const price = { shown: PRICE };

  const showTotal = () => {
    totalEl.textContent = (Math.round(price.shown / 100) * 100).toLocaleString('ko-KR');
  };

  function setNotice(text) {
    noticeEl.textContent = text;
    noticeEl.hidden = !text;
    if (text) bar.classList.remove('low');
  }

  function say(text) {
    clearTimeout(noticeTimer);
    setNotice(text);
    noticeTimer = setTimeout(() => setNotice(''), 3600);
  }

  function setQty(next) {
    qty = Math.max(1, Math.min(MAX_QTY, next));
    qtyEl.textContent = String(qty);
    if (canMove()) {
      gsap.to(price, { shown: PRICE * qty, duration: .65, ease: 'power3.out', overwrite: true, onUpdate: showTotal });
    } else {
      price.shown = PRICE * qty;
      showTotal();
    }
  }

  /* ---------- 제품 영상 ---------- */

  const film = document.getElementById('film');
  // 방문자가 직접 멈췄거나 '동작 줄이기'를 켰다면 저절로 재생하지 않습니다.
  let filmHeld = !window.matchMedia(MOTION).matches;
  // 브라우저가 소리 있는 재생을 막으면 음소거로 다시 시도합니다.
  const playFilm = () => film.play().catch((err) => {
    if (err.name !== 'NotAllowedError' || film.muted) return;
    film.muted = true;
    film.play().catch(() => {});
  });

  function showFilmState() {
    const play = $('[data-action="filmPlay"]');
    const sound = $('[data-action="filmSound"]');
    play.classList.toggle('on', !film.paused);
    play.setAttribute('aria-label', film.paused ? '영상 재생' : '영상 멈추기');
    sound.classList.toggle('on', !film.muted);
    sound.setAttribute('aria-label', film.muted ? '소리 켜기' : '소리 끄기');
  }
  ['play', 'pause', 'volumechange'].forEach((type) => film.addEventListener(type, showFilmState));

  // 화면에 보일 때만 재생합니다.
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) film.pause();
    else if (!filmHeld) playFilm();
  }, { threshold: .25 }).observe(film);

  const actions = {
    minus: () => setQty(qty - 1),
    plus: () => setQty(qty + 1),
    addCart: () => {
      cart += qty;
      cartEl.textContent = String(cart);
      if (canMove()) gsap.fromTo(cartEl, { scale: 1.45 }, { scale: 1, duration: .7, ease: 'power3.out', overwrite: true });
      say('장바구니에 ' + qty + '개를 담았어요.');
    },
    filmPlay: () => {
      filmHeld = !film.paused;
      if (filmHeld) film.pause();
      else playFilm();
    },
    filmSound: () => { film.muted = !film.muted; },
    notReady: () => say('아직 준비 중인 기능이에요.')
  };

  root.addEventListener('click', (e) => {
    const button = e.target.closest('[data-action]');
    if (button) actions[button.dataset.action]();
  });

  if (!hasGsap) return;

  /* ---------- 부드러운 스크롤 ---------- */

  gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const mm = gsap.matchMedia();

  mm.add(MOTION, () => {
    const html = document.documentElement;
    html.classList.add('gsap-scroll');

    // 터치 기기는 기본 스크롤이 이미 부드러우므로 그대로 둡니다.
    const smoother = ScrollSmoother.create({
      wrapper: '#smooth-wrapper',
      content: '#smooth-content',
      smooth: 2,
      smoothTouch: false
    });
    const smoothing = smoother.smooth() > 0;
    html.classList.toggle('smooth', smoothing);

    const removeHeader = followHeader(smoother, smoothing);
    const removeAnchors = handleAnchors(smoother);

    intro();
    reveals();
    innerParallax();

    // FAQ나 전성분을 펼치면 아래 요소의 위치를 다시 계산합니다.
    const onToggle = () => gsap.delayedCall(.7, () => ScrollTrigger.refresh());
    root.addEventListener('toggle', onToggle, true);

    return () => {
      removeHeader();
      removeAnchors();
      root.removeEventListener('toggle', onToggle, true);
      html.classList.remove('gsap-scroll', 'smooth');
    };
  });

  // 헤더: 첫 화면에서는 본문과 함께 움직이고, 지나친 뒤에는 위로 스크롤할 때만 나타납니다.
  function followHeader(smoother, smoothing) {
    let last = -1;
    const update = () => {
      const y = smoother.scrollTop();
      if (y === last && !(smoothing && last < 0)) return;
      const top = y - hero.offsetTop;
      const h = hero.offsetHeight;
      if (top > h * .8 && !hdr.classList.contains('on')) hdr.classList.add('on', 'up');
      else if (top <= 24) hdr.classList.remove('on', 'up');
      else if (hdr.classList.contains('on') && Math.abs(y - last) > .5) hdr.classList.toggle('up', y > last);
      // GSAP의 transform을 쓰면 CSS의 숨김 동작(translate)이 덮이므로 top으로 옮깁니다.
      if (smoothing) hdr.style.top = hdr.classList.contains('on') ? '' : hero.offsetTop - y + 'px';
      bar.classList.toggle('low', top < h * .35 && noticeEl.hidden);
      last = y;
    };
    gsap.ticker.add(update);
    update();
    return () => {
      gsap.ticker.remove(update);
      hdr.style.top = '';
      hdr.classList.remove('on', 'up');
      bar.classList.remove('low');
    };
  }

  function handleAnchors(smoother) {
    let move = null;
    const cancel = () => { if (move) move.kill(); move = null; };
    const offsetOf = (el) => (el === hero ? 0 : Math.min(smoother.offset(el, 'top 64px'), ScrollTrigger.maxScroll(window)));

    const onClick = (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      cancel();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      move = gsap.to(smoother, {
        scrollTop: offsetOf(target),
        duration: 1.7,
        ease: 'power3.inOut',
        onComplete: () => {
          move = null;
          target.tabIndex = -1;
          target.focus({ preventScroll: true });
        }
      });
    };

    // 이동 중에 사용자가 직접 스크롤하면 바로 멈춥니다.
    const stops = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    root.addEventListener('click', onClick);
    stops.forEach((type) => window.addEventListener(type, cancel, { passive: true }));

    // #faq처럼 위치가 붙은 주소로 들어온 경우
    const start = () => {
      ScrollTrigger.refresh();
      const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (target && smoother.scrollTop() < 5) smoother.scrollTop(offsetOf(target));
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });

    return () => {
      cancel();
      root.removeEventListener('click', onClick);
      window.removeEventListener('load', start);
      stops.forEach((type) => window.removeEventListener(type, cancel));
    };
  }

  /* ---------- 등장 애니메이션 ---------- */

  // "가볍게"라는 글자가 자리를 잡으며 가늘어집니다.
  function lighten(el, vars) {
    gsap.fromTo(el, { fontWeight: 800 }, { fontWeight: 200, duration: 2, ease: 'power2.inOut', ...vars });
  }

  function intro() {
    gsap.from(himg, { opacity: .25, duration: 1.6, ease: 'power2.out' });
    gsap.from(hdr, { opacity: 0, duration: 1.2, delay: .3, ease: 'power2.out' });
    gsap.from(hcopy.querySelectorAll('h1, p, a'), { opacity: 0, y: 24, duration: 1.2, delay: .4, stagger: .09, ease: 'power3.out', clearProps: 'transform,opacity' });
    lighten($('.hero .lite'), { delay: .7 });
  }

  function reveals() {
    const once = (trigger, start = 'top 85%') => ({ trigger, start, once: true });

    $$('[data-rv]').forEach((el) => {
      if (el.dataset.rv === 'photo') {
        gsap.fromTo(el,
          { clipPath: 'inset(10% 5% 10% 5%)', opacity: 0 },
          { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 1.4, ease: 'power3.out', clearProps: 'clipPath,opacity', scrollTrigger: once(el) });
        return;
      }
      const parts = el.dataset.rv === 'group' ? Array.from(el.children) : el;
      gsap.from(parts, { opacity: 0, y: 32, duration: 1.1, stagger: .09, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: once(el) });
    });

    // 특징 아이콘: 선이 그려지듯 나타납니다.
    const features = $('[aria-label="제품 특징"]');
    const strokes = Array.from(features.querySelectorAll('path'));
    strokes.forEach((p) => p.setAttribute('pathLength', '1'));
    gsap.fromTo(strokes,
      { strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 0 },
      { strokeDashoffset: 0, opacity: 1, duration: 1.4, stagger: .12, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset,opacity', scrollTrigger: once(features, 'top 95%') });

    // 피부 장벽 설명의 벽돌 표시
    const barrier = $('#barrier');
    gsap.from(barrier.querySelectorAll('span[aria-hidden]'), { scaleX: 0, transformOrigin: '0 50%', duration: .9, delay: .35, stagger: .15, ease: 'power3.out', clearProps: 'transform', scrollTrigger: once(barrier.querySelector('[data-rv="group"]'), 'top 75%') });

    lighten($('#texture .lite'), { scrollTrigger: once($('.tcopy'), 'top 75%') });
  }

  /* ---------- 패럴랙스 ---------- */

  function through(trigger) {
    return { trigger, start: 'top bottom', end: 'bottom top', scrub: true };
  }

  // 액자 속 사진: 틀은 그대로 두고 안의 사진만 조금 느리게 움직입니다.
  function innerParallax() {
    $$('.ph img, .tile img').forEach((img) => {
      gsap.fromTo(img, { yPercent: -4, scale: 1.1 }, { yPercent: 4, scale: 1.1, ease: 'none', scrollTrigger: through(img.parentElement) });
    });
    // 영상은 다가오듯 조금 커지며 자리를 잡습니다.
    const box = $('.film');
    gsap.fromTo(box, { scale: .9 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: box.parentElement, start: 'top bottom', end: 'center 55%', scrub: true } });
    const buy = $('#buy img');
    gsap.fromTo(buy, { objectPosition: '50% 38%' }, { objectPosition: '50% 58%', ease: 'none', scrollTrigger: through(buy) });
  }

  // 넓은 화면에서만 쓰는 깊이감
  mm.add('(min-width: 900px) and ' + MOTION, () => {
    const leave = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
    const depth = () => hero.offsetHeight;

    // 첫 화면: 배경은 천천히, 문구는 조금 빠르게 멀어집니다.
    gsap.fromTo(himg, { scale: 1.1 }, { scale: 1.04, duration: 2.4, ease: 'power3.out' });
    gsap.fromTo(himg, { y: 0 }, { y: () => depth() * .16, ease: 'none', scrollTrigger: { ...leave, invalidateOnRefresh: true } });
    gsap.fromTo(hcopy, { y: 0, opacity: 1 }, { y: () => depth() * -.1, opacity: 0, ease: 'none', scrollTrigger: { ...leave, end: '75% top', invalidateOnRefresh: true } });

    const slideX = gsap.quickTo(himg, 'x', { duration: 1.2, ease: 'power3.out' });
    const onMove = (e) => { if (e.pointerType !== 'touch') slideX((.5 - e.clientX / window.innerWidth) * 20); };
    hero.addEventListener('pointermove', onMove);

    // 제품 병은 배경 판보다 앞에 떠 있는 것처럼 움직입니다.
    const bottles = $('.bright');
    gsap.fromTo(bottles, { y: 40 }, { y: -40, ease: 'none', scrollTrigger: through(bottles.parentElement) });

    // 제형 사진 (xPercent는 원래 디자인의 가로 위치)
    const texture = $('.timg');
    gsap.fromTo(texture, { x: 0, xPercent: -13, y: -26, scale: 1.1 }, { x: 0, xPercent: -13, y: 26, scale: 1.1, ease: 'none', scrollTrigger: through(texture.parentElement) });

    return () => hero.removeEventListener('pointermove', onMove);
  });

  // 글꼴이 늦게 적용되면 높이가 달라지므로 위치를 다시 계산합니다.
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
