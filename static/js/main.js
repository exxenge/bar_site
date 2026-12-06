/* =========================================================
   ПИВОРАМА — анимации (GSAP 3.12 + ScrollTrigger + Lenis)
   Если CDN не загрузился — сайт просто работает без анимаций.
   ========================================================= */
(function () {
    'use strict';

    var doc = document.documentElement;
    var hasGSAP = typeof window.gsap !== 'undefined';
    var hasST = hasGSAP && typeof window.ScrollTrigger !== 'undefined';
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var isReturning = doc.classList.contains('is-returning');
    var animate = hasGSAP && hasST && !reduceMotion;

    doc.classList.add(animate ? 'gsap-on' : 'no-gsap');
    if (hasST) gsap.registerPlugin(ScrollTrigger);

    // ---------- утилиты ----------
    function safe(name, fn) {
        try { fn(); } catch (e) { if (window.console) console.error('[pivorama] ' + name, e); }
    }
    function $(s, c) { return (c || document).querySelector(s); }
    function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
    function headerHeight() {
        var h = $('#site-header');
        return h ? h.offsetHeight : 0;
    }

    /* Разбивка текста на буквы (свой SplitText — плагин GSAP платный).
       Слова оборачиваются в .word, чтобы перенос был только по пробелам.
       Вложенные теги (<em>, <span>) сохраняются. */
    function splitChars(el) {
        if (el.__chars) return el.__chars;
        var label = el.textContent.replace(/\s+/g, ' ').trim();

        (function walk(node) {
            Array.prototype.slice.call(node.childNodes).forEach(function (n) {
                if (n.nodeType === 3) {
                    var frag = document.createDocumentFragment();
                    n.textContent.split(/(\s+)/).forEach(function (part) {
                        if (!part) return;
                        if (/^\s+$/.test(part)) {
                            frag.appendChild(document.createTextNode(' '));
                            return;
                        }
                        var word = document.createElement('span');
                        word.className = 'word';
                        word.setAttribute('aria-hidden', 'true');
                        Array.from(part).forEach(function (ch) {
                            var c = document.createElement('span');
                            c.className = 'char';
                            c.textContent = ch;
                            word.appendChild(c);
                        });
                        frag.appendChild(word);
                    });
                    node.replaceChild(frag, n);
                } else if (n.nodeType === 1 && n.tagName !== 'BR') {
                    walk(n);
                }
            });
        })(el);

        el.setAttribute('aria-label', label);
        el.__chars = $$('.char', el);
        return el.__chars;
    }

    // ---------- 1. ПЛАВНЫЙ СКРОЛЛ (LENIS) ----------
    var lenis = null;
    safe('lenis', function () {
        if (typeof window.Lenis === 'undefined' || reduceMotion) return;
        lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
        window.__lenis = lenis;

        if (hasST) {
            lenis.on('scroll', ScrollTrigger.update);
            gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
            gsap.ticker.lagSmoothing(0);
        } else {
            var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
            requestAnimationFrame(raf);
        }
    });

    /* Общая функция прокрутки — её использует и menu.js */
    window.pivoScrollTo = function (target, offset) {
        offset = offset || 0;
        if (lenis) {
            lenis.scrollTo(target, { offset: -offset, duration: 1.2 });
            return;
        }
        var top = typeof target === 'number'
            ? target
            : target.getBoundingClientRect().top + window.pageYOffset - offset;
        window.scrollTo({ top: top, behavior: reduceMotion ? 'auto' : 'smooth' });
    };

    function onScroll(fn) {
        if (lenis) lenis.on('scroll', fn);
        else window.addEventListener('scroll', fn, { passive: true });
    }

    // ---------- 2. НАЧАЛЬНЫЕ СОСТОЯНИЯ (до снятия шторки) ----------
    function prepare() {
        if (!animate) return;

        var heroTitle = $('#hero-title');
        if (heroTitle) gsap.set(splitChars(heroTitle), { opacity: 0, yPercent: 40 });

        $$('[data-parallax-title], [data-chars]').forEach(function (el) {
            gsap.set(splitChars(el), { opacity: 0, yPercent: 90, rotationX: -80, transformPerspective: 600 });
        });

        $$('[data-split]').forEach(function (el) {
            gsap.set(splitChars(el), { opacity: 0, yPercent: 70 });
        });

        gsap.set('[data-intro]', { autoAlpha: 0, y: 30 });
        gsap.set('[data-field]', { autoAlpha: 0, y: 24 });
        gsap.set('[data-reveal]', { autoAlpha: 0, y: 40 });
        gsap.set('.menu-item', { autoAlpha: 0, y: 36 });
        gsap.set('.gallery-photo', { autoAlpha: 0, y: 60, rotationY: 0, transformPerspective: 1100 });
    }

    // ---------- 3. ПРЕЛОАДЕР 0 → 100 + ШТОРКА ----------
    function runPreloader(done) {
        var pre = $('#preloader');
        try { sessionStorage.setItem('pivo-visited', '1'); } catch (e) {}

        if (!pre) { done(); return; }

        var countEl = $('#preloader-count');
        var bar = $('#preloader-bar');
        var finished = false;

        if (lenis) lenis.stop();

        function lift() {
            if (finished) return;
            finished = true;
            if (lenis) lenis.start();

            if (hasGSAP) {
                var quick = isReturning || reduceMotion;
                gsap.to(pre, {
                    yPercent: -100,
                    duration: quick ? 0.75 : 1.05,
                    ease: 'expo.inOut',
                    onComplete: function () { if (pre.parentNode) pre.parentNode.removeChild(pre); }
                });
                gsap.delayedCall(quick ? 0.3 : 0.5, done);
            } else {
                pre.style.transition = 'transform .8s cubic-bezier(.76,0,.24,1)';
                pre.style.transform = 'translateY(-100%)';
                setTimeout(function () { if (pre.parentNode) pre.parentNode.removeChild(pre); }, 900);
                done();
            }
        }

        // повторный заход в рамках сессии — только короткая шторка
        if (isReturning || reduceMotion) {
            setTimeout(lift, 60);
            return;
        }

        // первый заход: счётчик. Минимум 1.5 c, максимум 2.2 c (+ шторка) — укладываемся в 2.5 c
        var MIN = 1500;
        var MAX = 2200;
        var loaded = document.readyState === 'complete';
        window.addEventListener('load', function () { loaded = true; });
        var start = performance.now();
        var shown = 0;

        function tick(now) {
            var t = now - start;
            var p = Math.min(t / MIN, 1);
            var eased = 1 - Math.pow(1 - p, 3);
            var cap = (loaded || t >= MAX) ? 100 : 92;
            var val = Math.min(Math.round(eased * 100), cap);
            if (t >= MAX) val = 100;
            if (val > shown) shown = val;

            if (countEl) countEl.textContent = shown;
            if (bar) bar.style.transform = 'scaleX(' + (shown / 100) + ')';

            if (shown >= 100) {
                // неоновая вспышка на «100»
                if (hasGSAP && countEl) {
                    gsap.fromTo(countEl.parentNode,
                        { color: '#FFD08A', textShadow: '0 0 10px #FFB347, 0 0 40px #FFB347, 0 0 90px #ff8c28' },
                        { color: '#e8e4d8', textShadow: '0 0 40px rgba(255,179,71,.25)', duration: 0.5 });
                }
                setTimeout(lift, 180);
                return;
            }
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    }

    // ---------- 4. ИНТРО ПОСЛЕ ШТОРКИ ----------
    function intro() {
        doc.classList.add('is-ready');
        if (!animate) return;

        var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

        // ПИВОРАМА — «зажигание неоновой трубки»
        var heroTitle = $('#hero-title');
        if (heroTitle) {
            var chars = splitChars(heroTitle);
            tl.to(chars, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.05 }, 0);
            tl.to(chars, {
                keyframes: { opacity: [0, 1, 0.15, 1, 0.4, 1, 0.8, 1] },
                duration: 0.9,
                ease: 'none',
                stagger: { each: 0.07, from: 'random' }
            }, 0.05);
            tl.fromTo(heroTitle,
                { filter: 'brightness(2.4)' },
                { filter: 'brightness(1)', duration: 1.1, ease: 'power2.out', clearProps: 'filter' }, 0.75);
            tl.add(function () { heroTitle.classList.add('is-lit'); }, 0.8);

            var glow = $('#hero-glow');
            if (glow) tl.to(glow, { opacity: 0.85, duration: 1.2 }, 0.6);
        }

        // заголовки страниц и «побуквенные» заголовки
        $$('[data-parallax-title], [data-chars]').forEach(function (el, i) {
            tl.to(splitChars(el), {
                opacity: 1,
                yPercent: 0,
                rotationX: 0,
                duration: 1,
                ease: 'expo.out',
                stagger: 0.035
            }, 0.05 + i * 0.1);
        });

        var intros = $$('[data-intro]');
        if (intros.length) {
            tl.to(intros, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.09 }, heroTitle ? 0.7 : 0.35);
        }

        var fields = $$('[data-field]');
        if (fields.length) {
            tl.to(fields, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.06 }, 0.55);
        }
    }

    // ---------- 5. СКРОЛЛ-АНИМАЦИИ ----------
    function setupScroll() {
        if (!animate) return;

        // общий fade-in + translateY
        var reveal = function (batch) {
            gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.1, overwrite: 'auto' });
        };
        ScrollTrigger.batch('[data-reveal]', {
            start: 'top 90%',
            once: true,
            onEnter: reveal,
            onLeave: reveal,
            onEnterBack: reveal
        });

        // заголовки секций — буквы выезжают снизу
        $$('[data-split]').forEach(function (el) {
            gsap.to(splitChars(el), {
                opacity: 1,
                yPercent: 0,
                duration: 0.9,
                ease: 'power4.out',
                stagger: 0.025,
                scrollTrigger: { trigger: el, start: 'top 88%', once: true }
            });
        });

        // МЕНЮ: карточки появляются по очереди (без pinning!)
        var items = $$('.menu-item');
        if (items.length) {
            var showItems = function (batch) {
                gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.75, ease: 'power3.out', stagger: 0.06, overwrite: 'auto' });
            };
            ScrollTrigger.batch(items, {
                start: 'top 94%',
                once: true,
                interval: 0.08,
                batchMax: 8,
                onEnter: showItems,
                onLeave: showItems,
                onEnterBack: showItems
            });
        }

        // заголовок страницы (МЕНЮ / О БАРЕ) — параллакс
        $$('[data-parallax-title]').forEach(function (el) {
            gsap.to(el, {
                yPercent: 45,
                opacity: 0.25,
                ease: 'none',
                scrollTrigger: { trigger: el.closest('.page-hero') || el, start: 0, end: 'bottom top', scrub: true }
            });
        });

        // ГЛАВНАЯ: hero уплывает при скролле
        var hero = $('#hero');
        if (hero) {
            gsap.to('.hero__content', {
                y: function () { return hero.offsetHeight * 0.28; },
                opacity: 0,
                ease: 'none',
                scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
            });
            gsap.to('#hero-title', {
                scale: 0.88,
                ease: 'none',
                scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
            });
            gsap.to('[data-hero-bg]', {
                yPercent: 12,
                scale: 1.18,
                ease: 'none',
                scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
            });
            gsap.to('.hero__hours, .hero__scroll', {
                opacity: 0,
                ease: 'none',
                scrollTrigger: { trigger: hero, start: 'top top', end: '30% top', scrub: true }
            });
        }

        // фото плывут с другой скоростью
        $$('[data-parallax-img]').forEach(function (img) {
            var frame = img.parentElement;
            gsap.fromTo(img, { yPercent: -13 }, {
                yPercent: 0,
                ease: 'none',
                scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true }
            });
        });

        // ГАЛЕРЕЯ: по одному, с 3D-поворотом
        var photos = $$('.gallery-photo');
        if (photos.length) {
            photos.forEach(function (ph, i) {
                var fromLeft = ph.getBoundingClientRect().left + ph.offsetWidth / 2 < window.innerWidth / 2;
                gsap.set(ph, { rotationY: fromLeft ? 38 : -38, transformOrigin: fromLeft ? 'left center' : 'right center' });
            });
            var showPhotos = function (batch) {
                gsap.to(batch, {
                    autoAlpha: 1,
                    y: 0,
                    rotationY: 0,
                    duration: 1.3,
                    ease: 'power3.out',
                    stagger: 0.18,
                    overwrite: 'auto'
                });
            };
            ScrollTrigger.batch(photos, { start: 'top 88%', once: true, onEnter: showPhotos, onLeave: showPhotos, onEnterBack: showPhotos });
        }

        // счётчики цифр
        $$('[data-count]').forEach(function (el) {
            var target = parseInt(el.getAttribute('data-count'), 10) || 0;
            var obj = { v: 0 };
            el.textContent = '0';
            ScrollTrigger.create({
                trigger: el,
                start: 'top 90%',
                once: true,
                onEnter: function () {
                    gsap.to(obj, {
                        v: target,
                        duration: 1.6,
                        ease: 'power2.out',
                        onUpdate: function () { el.textContent = Math.round(obj.v); }
                    });
                }
            });
        });

        // ФУТЕР: гигантское слово поднимается, всё плавно гаснет
        var giant = $('.footer-giant');
        if (giant) {
            gsap.fromTo(giant, { yPercent: 55, opacity: 0 }, {
                yPercent: 0,
                opacity: 1,
                ease: 'none',
                scrollTrigger: { trigger: '.site-footer', start: 'top bottom', end: 'bottom bottom', scrub: true }
            });
        }

        // поиск в меню меняет высоту страницы → показываем всё и пересчитываем триггеры
        var search = $('#search-input');
        if (search) {
            var refreshTimer;
            search.addEventListener('input', function () {
                gsap.set('.menu-item', { autoAlpha: 1, y: 0 });
                clearTimeout(refreshTimer);
                refreshTimer = setTimeout(function () { ScrollTrigger.refresh(); }, 150);
            });
        }

        // после загрузки шрифтов/картинок размеры меняются
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
        }
        window.addEventListener('load', function () { ScrollTrigger.refresh(); });
    }

    // ---------- 6. БЕГУЩАЯ СТРОКА ----------
    function setupMarquee() {
        var track = $('#marquee-track');
        if (!track || !animate) return;

        var loop = null;
        var skewTo = gsap.quickTo(track, 'skewX', { duration: 0.5, ease: 'power3' });

        function build() {
            if (loop) loop.kill();
            gsap.set(track, { x: 0 });
            var first = track.children[0];
            var groupW = first.offsetWidth;
            if (!groupW) return;
            // добавляем копии, чтобы не было «дырки» на широких экранах
            var guard = 0;
            while (track.scrollWidth < groupW + window.innerWidth && guard < 6) {
                track.appendChild(first.cloneNode(true));
                guard++;
            }
            loop = gsap.to(track, { x: -groupW, duration: groupW / 90, ease: 'none', repeat: -1 });
        }

        build();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
        var rt;
        window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 200); });

        // от скорости скролла — ускорение и наклон
        ScrollTrigger.create({
            trigger: track.parentElement,
            start: 'top bottom',
            end: 'bottom top',
            onUpdate: function (self) {
                var v = self.getVelocity();
                var boost = 1 + Math.min(Math.abs(v) / 300, 5);
                if (loop) gsap.to(loop, { timeScale: boost, duration: 0.2, overwrite: true, onComplete: function () {
                    gsap.to(loop, { timeScale: 1, duration: 1.2, ease: 'power2.out' });
                } });
                skewTo(gsap.utils.clamp(-10, 10, -v / 180));
            },
            onToggle: function () { skewTo(0); }
        });
        ScrollTrigger.addEventListener('scrollEnd', function () { skewTo(0); });
    }

    // ---------- 7. СВЕЧЕНИЕ ЗА КУРСОРОМ (HERO) ----------
    function setupHeroGlow() {
        var hero = $('#hero');
        var glow = $('#hero-glow');
        if (!hero || !glow || !hasGSAP) return;

        gsap.set(glow, { x: hero.offsetWidth / 2, y: hero.offsetHeight / 2 });
        if (!animate) { gsap.set(glow, { opacity: 0.6 }); return; }

        if (finePointer) {
            var gx = gsap.quickTo(glow, 'x', { duration: 0.9, ease: 'power3' });
            var gy = gsap.quickTo(glow, 'y', { duration: 0.9, ease: 'power3' });
            hero.addEventListener('pointermove', function (e) {
                var r = hero.getBoundingClientRect();
                gx(e.clientX - r.left);
                gy(e.clientY - r.top);
            });
            hero.addEventListener('pointerenter', function () { gsap.to(glow, { opacity: 1, duration: 0.5 }); });
            hero.addEventListener('pointerleave', function () { gsap.to(glow, { opacity: 0.45, duration: 0.8 }); });
        } else {
            // на телефоне свечение медленно «плавает» само
            gsap.to(glow, {
                x: function () { return hero.offsetWidth * 0.25; },
                y: function () { return hero.offsetHeight * 0.62; },
                duration: 5,
                ease: 'sine.inOut',
                yoyo: true,
                repeat: -1
            });
        }
    }

    // ---------- 8. МАГНИТНЫЕ КНОПКИ ----------
    function setupMagnetic() {
        if (!animate || !finePointer) return;
        $$('[data-magnetic]').forEach(function (el) {
            var strength = parseFloat(el.getAttribute('data-magnetic')) || 0.35;
            var inner = el.querySelector('span');
            var xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
            var yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
            var ixTo = inner ? gsap.quickTo(inner, 'x', { duration: 0.6, ease: 'power3' }) : null;
            var iyTo = inner ? gsap.quickTo(inner, 'y', { duration: 0.6, ease: 'power3' }) : null;

            el.addEventListener('pointermove', function (e) {
                var r = el.getBoundingClientRect();
                var dx = e.clientX - (r.left + r.width / 2);
                var dy = e.clientY - (r.top + r.height / 2);
                xTo(dx * strength);
                yTo(dy * strength);
                if (ixTo) { ixTo(dx * strength * 0.35); iyTo(dy * strength * 0.35); }
            });
            el.addEventListener('pointerleave', function () {
                xTo(0); yTo(0);
                if (ixTo) { ixTo(0); iyTo(0); }
            });
        });
    }

    // ---------- 9. 3D-НАКЛОН (карточки меню, фото, фичи) ----------
    function attachTilt(el, max, scale) {
        var rx = null;
        var ry = null;

        el.addEventListener('pointerenter', function () {
            if (!rx) {
                gsap.set(el, { transformPerspective: 900 });
                rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3' });
                ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3' });
            }
            gsap.to(el, { scale: scale, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
        });

        el.addEventListener('pointermove', function (e) {
            if (!rx) return;
            var r = el.getBoundingClientRect();
            var px = (e.clientX - r.left) / r.width;
            var py = (e.clientY - r.top) / r.height;
            ry((px - 0.5) * 2 * max);
            rx(-(py - 0.5) * 2 * max);
            el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
            el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        });

        el.addEventListener('pointerleave', function () {
            if (rx) { rx(0); ry(0); }
            gsap.to(el, { scale: 1, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
        });
    }

    function setupTilt() {
        if (!animate || !finePointer) return;
        $$('.menu-item').forEach(function (el) { attachTilt(el, 6, 1.02); });
        $$('[data-tilt]').forEach(function (el) { attachTilt(el, 8, 1.02); });
    }

    // ---------- 10. ШАПКА + МОБИЛЬНОЕ МЕНЮ ----------
    function setupHeader() {
        var header = $('#site-header');
        var burger = $('#burger');
        if (!header) return;

        var update = function () {
            header.classList.toggle('is-scrolled', window.pageYOffset > 30);
        };
        onScroll(update);
        update();

        if (!burger) return;

        function setOpen(open) {
            document.body.classList.toggle('nav-open', open);
            burger.setAttribute('aria-expanded', open ? 'true' : 'false');
            burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
            if (lenis) { if (open) lenis.stop(); else lenis.start(); }
            else document.body.style.overflow = open ? 'hidden' : '';

            if (open && animate) {
                gsap.fromTo('.site-nav .nav-link',
                    { yPercent: 80, opacity: 0 },
                    { yPercent: 0, opacity: 1, duration: 0.8, ease: 'expo.out', stagger: 0.07, delay: 0.15 });
                gsap.fromTo('.nav-mobile-info', { opacity: 0 }, { opacity: 1, duration: 0.6, delay: 0.5 });
            }
        }

        burger.addEventListener('click', function () {
            setOpen(!document.body.classList.contains('nav-open'));
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && document.body.classList.contains('nav-open')) setOpen(false);
        });
        window.addEventListener('resize', function () {
            if (window.innerWidth > 900 && document.body.classList.contains('nav-open')) setOpen(false);
        });
    }

    // ---------- 11. КНОПКА НАВЕРХ ----------
    function setupScrollTop() {
        var btn = $('#scroll-top');
        if (!btn) return;
        var update = function () {
            btn.classList.toggle('visible', window.pageYOffset > 400);
        };
        onScroll(update);
        update();
        btn.addEventListener('click', function () { window.pivoScrollTo(0); });
    }

    // ---------- 12. «ПИВОРАМА» ВЫХОДИТ ЗА КРАЯ ЭКРАНА ----------
    /* Подгоняем размер под реальную ширину шрифта: ~85% ширины окна,
       но не выше 35% высоты экрана (чтобы кнопки помещались) */
    function fitHeroTitle() {
        var el = $('#hero-title');
        if (!el) return;

        function fit() {
            el.style.fontSize = '';
            var range = document.createRange();
            range.selectNodeContents(el);
            var scale = (hasGSAP && gsap.getProperty) ? (parseFloat(gsap.getProperty(el, 'scale')) || 1) : 1;
            var width = range.getBoundingClientRect().width / scale;
            var height = range.getBoundingClientRect().height / scale;
            if (!width) return;

            var current = parseFloat(window.getComputedStyle(el).fontSize);

            // Считаем нужный размер по ширине (85% экрана) и по высоте (35% экрана)
            var targetWidth = current * (window.innerWidth * 0.85 / width);
            var targetHeight = current * (window.innerHeight * 0.35 / height);

            // Берем наименьшее, чтобы точно влезло
            var target = Math.min(targetWidth, targetHeight);

            el.style.fontSize = target.toFixed(1) + 'px';
        }

        fit();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
        var t;
        window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fit, 150); });
    }

    // ---------- ЗАПУСК ----------
    safe('fitHero', fitHeroTitle);
    safe('prepare', prepare);
    safe('header', setupHeader);
    safe('scrollTop', setupScrollTop);
    safe('heroGlow', setupHeroGlow);
    safe('magnetic', setupMagnetic);
    safe('tilt', setupTilt);

    try {
        runPreloader(function () {
            safe('intro', intro);
            safe('scroll', setupScroll);
            safe('marquee', setupMarquee);
        });
        window.__pivoReady = true;
    } catch (e) {
        var p = $('#preloader');
        if (p && p.parentNode) p.parentNode.removeChild(p);
        safe('intro', intro);
        safe('scroll', setupScroll);
        window.__pivoReady = true;
    }
})();