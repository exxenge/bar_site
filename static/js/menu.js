// ============ МЕНЮ: ПОИСК, ВКЛАДКИ, ОГЛАВЛЕНИЕ ============
// Анимации карточек — в main.js. Здесь только логика.
document.addEventListener('DOMContentLoaded', function () {
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    const noResults = document.getElementById('no-results');
    const menuItems = document.querySelectorAll('.menu-item');
    const menuGroups = document.querySelectorAll('.menu-group');
    const menuSubgroups = document.querySelectorAll('.menu-subgroup');
    const controls = document.getElementById('menu-controls');
    const header = document.getElementById('site-header');

    // отступ сверху = шапка + липкая панель вкладок
    function getOffset() {
        const h = header ? header.offsetHeight : 0;
        const c = controls ? controls.offsetHeight : 0;
        return h + c + 16;
    }

    // плавная прокрутка (через Lenis, если он есть)
    function scrollToEl(target) {
        if (typeof window.pivoScrollTo === 'function') {
            window.pivoScrollTo(target, getOffset());
        } else {
            const top = target.getBoundingClientRect().top + window.pageYOffset - getOffset();
            window.scrollTo({ top: top, behavior: 'smooth' });
        }
    }

    // ============ ПОИСК ПО МЕНЮ ============
    if (searchInput) {
        searchInput.addEventListener('input', function () {
            const query = this.value.toLowerCase().trim();

            if (searchClear) {
                searchClear.style.display = query ? 'block' : 'none';
            }

            if (!query) {
                menuItems.forEach(item => item.style.display = '');
                menuGroups.forEach(g => g.style.display = '');
                menuSubgroups.forEach(s => s.style.display = '');
                if (noResults) noResults.style.display = 'none';
                return;
            }

            let visibleCount = 0;

            menuItems.forEach(item => {
                const name = (item.dataset.name || '').toLowerCase();
                const desc = (item.dataset.desc || '').toLowerCase();
                const volume = (item.dataset.volume || '').toLowerCase();

                const matches = name.includes(query) ||
                                desc.includes(query) ||
                                volume.includes(query);

                if (matches) {
                    item.style.display = '';
                    visibleCount++;
                } else {
                    item.style.display = 'none';
                }
            });

            menuSubgroups.forEach(sub => {
                const visibleItems = Array.from(sub.querySelectorAll('.menu-item')).filter(i => i.style.display !== 'none');
                sub.style.display = visibleItems.length > 0 ? '' : 'none';
            });

            menuGroups.forEach(group => {
                const visibleSubs = Array.from(group.querySelectorAll('.menu-subgroup')).filter(s => s.style.display !== 'none');
                group.style.display = visibleSubs.length > 0 ? '' : 'none';
            });

            if (noResults) {
                noResults.style.display = visibleCount === 0 ? 'block' : 'none';
            }
        });
    }

    if (searchClear) {
        searchClear.addEventListener('click', function () {
            searchInput.value = '';
            searchInput.dispatchEvent(new Event('input'));
            searchInput.focus();
        });
    }

    // ============ ВКЛАДКИ ГРУПП ============
    const groupTabs = document.querySelectorAll('.group-tab');

    groupTabs.forEach(tab => {
        tab.addEventListener('click', function () {
            const targetId = this.dataset.target;
            const target = document.getElementById(targetId);

            if (target) {
                groupTabs.forEach(t => t.classList.remove('active'));
                this.classList.add('active');

                document.querySelectorAll('.toc-group-link').forEach(link => {
                    link.classList.toggle('active', link.getAttribute('href').substring(1) === targetId);
                });

                scrollToEl(target);
            }
        });
    });

    // ============ ПЛАВНЫЙ СКРОЛЛ ПО ЯКОРЯМ В ОГЛАВЛЕНИИ ============
    const tocLinks = document.querySelectorAll('.toc a');

    tocLinks.forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href').substring(1);
            const target = document.getElementById(targetId);

            if (target) {
                const groupLink = this.closest('.toc-group').querySelector('.toc-group-link');
                if (groupLink) {
                    document.querySelectorAll('.toc-group-link').forEach(el => el.classList.remove('active'));
                    groupLink.classList.add('active');
                }
                document.querySelectorAll('.toc-sub a').forEach(el => el.classList.remove('active'));
                this.classList.add('active');

                const groupId = groupLink ? groupLink.getAttribute('href').substring(1) : null;
                if (groupId) {
                    groupTabs.forEach(t => {
                        t.classList.toggle('active', t.dataset.target === groupId);
                    });
                }

                scrollToEl(target);
            }
        });
    });

    // ============ ПОДСВЕТКА АКТИВНОЙ ГРУППЫ И ПОДГРУППЫ ПРИ СКРОЛЛЕ ============
    const tocGroupLinks = document.querySelectorAll('.toc-group-link');
    const tocSubLinks = document.querySelectorAll('.toc-sub a');
    const tabsContainer = document.querySelector('.group-tabs-scroll');
    const sidebar = document.querySelector('.menu-sidebar');
    let lastActiveGroup = null;
    let lastActiveSub = null;
    let ticking = false;

    function topOf(el) {
        return el.getBoundingClientRect().top;
    }

    function setActiveToc() {
        ticking = false;
        const line = getOffset() + 20;

        let activeGroupId = null;
        menuGroups.forEach(group => {
            if (group.style.display !== 'none' && topOf(group) <= line) {
                activeGroupId = group.id;
            }
        });

        let activeSubId = null;
        menuSubgroups.forEach(sub => {
            if (sub.style.display !== 'none' && topOf(sub) <= line) {
                activeSubId = sub.id;
            }
        });

        // подгруппа должна принадлежать активной группе (иначе — первая подгруппа группы)
        if (activeGroupId) {
            const activeGroup = document.getElementById(activeGroupId);
            const sub = activeSubId ? document.getElementById(activeSubId) : null;
            if (!sub || !activeGroup.contains(sub)) {
                const first = Array.from(activeGroup.querySelectorAll('.menu-subgroup')).find(s => s.style.display !== 'none');
                activeSubId = first ? first.id : null;
            }
        }

        tocGroupLinks.forEach(link => {
            link.classList.toggle('active', link.getAttribute('href').substring(1) === activeGroupId);
        });

        tocSubLinks.forEach(link => {
            link.classList.toggle('active', link.getAttribute('href').substring(1) === activeSubId);
        });

        groupTabs.forEach(tab => {
            tab.classList.toggle('active', tab.dataset.target === activeGroupId);
        });

        // оглавление слева само докручивается до активного пункта
        if (activeSubId !== lastActiveSub) {
            lastActiveSub = activeSubId;
            const activeLink = document.querySelector('.toc-sub a.active');
            if (sidebar && activeLink && sidebar.scrollHeight > sidebar.clientHeight) {
                const linkTop = activeLink.getBoundingClientRect().top - sidebar.getBoundingClientRect().top + sidebar.scrollTop;
                sidebar.scrollTo({ top: Math.max(0, linkTop - sidebar.clientHeight / 3), behavior: 'smooth' });
            }
        }

        // на телефоне подкручиваем ленту вкладок к активной
        if (activeGroupId !== lastActiveGroup) {
            lastActiveGroup = activeGroupId;
            const activeTab = document.querySelector('.group-tab.active');
            if (activeTab && tabsContainer && tabsContainer.scrollWidth > tabsContainer.clientWidth) {
                const left = activeTab.offsetLeft - (tabsContainer.clientWidth - activeTab.offsetWidth) / 2;
                tabsContainer.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
            }
        }
    }

    function requestTick() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(setActiveToc);
        }
    }

    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', requestTick);
    setActiveToc();

    // ============ СТРЕЛКИ ДЛЯ ВКЛАДОК НА МОБИЛЬНОМ ============
    const arrowLeft = document.querySelector('.tabs-arrow-left');
    const arrowRight = document.querySelector('.tabs-arrow-right');

    if (tabsContainer && arrowLeft && arrowRight) {
        arrowLeft.addEventListener('click', function () {
            tabsContainer.scrollBy({ left: -150, behavior: 'smooth' });
        });

        arrowRight.addEventListener('click', function () {
            tabsContainer.scrollBy({ left: 150, behavior: 'smooth' });
        });

        function updateArrows() {
            const scrollLeft = tabsContainer.scrollLeft;
            const maxScroll = tabsContainer.scrollWidth - tabsContainer.clientWidth;

            // Если контент полностью влезает — обе стрелки бледные
            if (maxScroll <= 5) {
                arrowLeft.style.opacity = '0.3';
                arrowRight.style.opacity = '0.3';
                arrowLeft.disabled = true;
                arrowRight.disabled = true;
                return;
            }

            arrowLeft.style.opacity = scrollLeft > 5 ? '1' : '0.3';
            arrowRight.style.opacity = scrollLeft < maxScroll - 5 ? '1' : '0.3';
            arrowLeft.disabled = scrollLeft <= 5;
            arrowRight.disabled = scrollLeft >= maxScroll - 5;
        }

        tabsContainer.addEventListener('scroll', updateArrows);
        window.addEventListener('resize', updateArrows);
        updateArrows();
    }

    // ============ ПЕРЕХОД ПО ССЫЛКЕ С ЯКОРЕМ (/menu#group-2) ============
    if (window.location.hash) {
        const target = document.getElementById(window.location.hash.substring(1));
        if (target) {
            setTimeout(() => scrollToEl(target), 400);
        }
    }
});
