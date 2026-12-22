const q = document.getElementById('q');
const sections = [...document.querySelectorAll('#all section')];
const empty = document.getElementById('empty');
const count = document.getElementById('count');
const sideNav = document.getElementById('sideNav');
const toast = document.getElementById('toast');
const scrollTopBtn = document.getElementById('scrollTopBtn');
const filterBtns = [...document.querySelectorAll('.pill-btn')];

const statTotal = document.getElementById('statTotal');
const statSections = document.getElementById('statSections');
const statLearned = document.getElementById('statLearned');
const heroProgressText = document.getElementById('heroProgressText');
const heroProgressFill = document.getElementById('heroProgressFill');

const STORAGE_KEY = 'bs6_konspekt_learned_v1';
const STAR_KEY = 'bs6_konspekt_starred_v1';
const THEME_KEY = 'bs6_konspekt_theme_v1';

let learnedSet = new Set();
let starredSet = new Set();
let activeFilter = 'all';
let allItems = [];
let quizPool = [];

// Load saved progress safely
try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) learnedSet = new Set(saved);
    const savedStars = JSON.parse(localStorage.getItem(STAR_KEY) || '[]');
    if (Array.isArray(savedStars)) starredSet = new Set(savedStars);
} catch (e) {}

function saveProgress() {
    try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...learnedSet]));
    } catch (e) {}
}

function saveStars() {
    try {
    localStorage.setItem(STAR_KEY, JSON.stringify([...starredSet]));
    } catch (e) {}
}

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightText(el, term) {
    const raw = el.dataset.rawText || el.textContent;
    if (!el.dataset.rawText) el.dataset.rawText = raw;
    if (!term) {
    el.textContent = raw;
    return;
    }
    const regex = new RegExp(`(${escapeRegExp(term)})`, 'gi');
    el.innerHTML = raw.replace(regex, '<mark class="hl">$1</mark>');
}

function slug(s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function notify(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove('show'), 1800);
}

function copyText(value) {
    const t = document.createElement('textarea');
    t.value = value;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    try {
    document.execCommand('copy');
    notify('✓ Nusxalandi: ' + value);
    } catch (e) {
    notify('Nusxalab bo‘lmadi: ' + value);
    }
    t.remove();
}

// Build sidebar, section badges, and card action buttons
sections.forEach((sec, secIdx) => {
    const h = sec.querySelector('h2');
    const items = [...sec.querySelectorAll('.item')];
    const id = 'section-' + slug(h.textContent) + '-' + secIdx;
    sec.id = id;

    // Wrap h2 with section-head & count badge
    const headWrap = document.createElement('div');
    headWrap.className = 'section-head';
    h.parentNode.insertBefore(headWrap, h);
    headWrap.appendChild(h);

    const secBadge = document.createElement('span');
    secBadge.className = 'sec-count';
    secBadge.textContent = items.length + ' ta';
    headWrap.appendChild(secBadge);

    // Sidebar nav link
    const a = document.createElement('a');
    a.className = 'navlink';
    a.href = '#' + id;
    a.dataset.target = id;
    a.innerHTML = `<span class="nav-label">${h.textContent}</span><span class="nav-badge">${items.length}</span>`;
    sideNav.appendChild(a);

    // Add action buttons to each item
    items.forEach((item, itemIdx) => {
    const codeEl = item.querySelector('.blue code');
    const meaningEl = item.querySelector('.blue .meaning');
    if (!codeEl) return;
    const codeText = codeEl.textContent.trim();
    const meaningText = meaningEl ? meaningEl.textContent.trim() : '';
    codeEl.dataset.rawText = codeText;
    if (meaningEl) meaningEl.dataset.rawText = meaningText;

    const itemKey = `${id}__${codeText}__${itemIdx}`;
    item.dataset.key = itemKey;
    allItems.push(item);
    if (meaningText) quizPool.push({ code: codeText, meaning: meaningText });

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    // Star / Bookmark button
    const starBtn = document.createElement('button');
    starBtn.className = 'icon-btn star-btn';
    starBtn.type = 'button';
    starBtn.title = 'Sevimlilarga qo‘shish';
    starBtn.setAttribute('aria-label', 'Sevimli: ' + codeText);
    starBtn.textContent = starredSet.has(itemKey) ? '★' : '☆';

    if (starredSet.has(itemKey)) {
        item.classList.add('starred');
        starBtn.classList.add('active');
    }

    starBtn.addEventListener('click', () => {
        if (starredSet.has(itemKey)) {
        starredSet.delete(itemKey);
        item.classList.remove('starred');
        starBtn.classList.remove('active');
        starBtn.textContent = '☆';
        } else {
        starredSet.add(itemKey);
        item.classList.add('starred');
        starBtn.classList.add('active');
        starBtn.textContent = '★';
        notify('★ Sevimlilarga qo‘shildi: ' + codeText);
        }
        saveStars();
        if (activeFilter === 'starred') filter();
    });

    // Learned toggle button
    const checkBtn = document.createElement('button');
    checkBtn.className = 'icon-btn check-btn';
    checkBtn.type = 'button';
    checkBtn.title = 'O‘rganildi deb belgilash';
    checkBtn.setAttribute('aria-label', 'O‘rganildi: ' + codeText);
    checkBtn.textContent = '✓';

    if (learnedSet.has(itemKey)) {
        item.classList.add('learned');
        checkBtn.classList.add('done');
    }

    checkBtn.addEventListener('click', () => {
        if (learnedSet.has(itemKey)) {
        learnedSet.delete(itemKey);
        item.classList.remove('learned');
        checkBtn.classList.remove('done');
        } else {
        learnedSet.add(itemKey);
        item.classList.add('learned');
        checkBtn.classList.add('done');
        }
        saveProgress();
        updateStats();
        if (activeFilter !== 'all') filter();
    });

    // Copy button
    const copyBtn = document.createElement('button');
    copyBtn.className = 'icon-btn copy';
    copyBtn.type = 'button';
    copyBtn.title = 'Class nomini nusxalash';
    copyBtn.setAttribute('aria-label', 'Nusxalash: ' + codeText);
    copyBtn.textContent = '⧉';
    copyBtn.addEventListener('click', () => copyText(codeText));

    actions.appendChild(starBtn);
    actions.appendChild(checkBtn);
    actions.appendChild(copyBtn);
    item.appendChild(actions);
    });
});

function updateStats() {
    const total = allItems.length;
    const learned = allItems.filter(el => learnedSet.has(el.dataset.key)).length;
    const pct = total ? Math.round((learned / total) * 100) : 0;

    statTotal.textContent = total;
    statSections.textContent = sections.length;
    statLearned.textContent = pct + '%';
    heroProgressText.textContent = `${learned} / ${total} o‘rganildi`;
    heroProgressFill.style.width = pct + '%';
}

function filter() {
    const term = q.value.toLowerCase().trim();
    let visibleTotal = 0;

    sections.forEach(sec => {
    let secVisible = 0;
    sec.querySelectorAll('.item').forEach(item => {
        const matchesText = item.textContent.toLowerCase().includes(term);
        const isLearned = learnedSet.has(item.dataset.key);
        const isStarred = starredSet.has(item.dataset.key);
        const matchesFilter =
        activeFilter === 'all' ||
        (activeFilter === 'learned' && isLearned) ||
        (activeFilter === 'unlearned' && !isLearned) ||
        (activeFilter === 'starred' && isStarred);

        const ok = matchesText && matchesFilter;
        item.style.display = ok ? 'grid' : 'none';
        if (ok) {
        const codeEl = item.querySelector('.blue code');
        const meaningEl = item.querySelector('.blue .meaning');
        if (codeEl) highlightText(codeEl, term);
        if (meaningEl) highlightText(meaningEl, term);
        secVisible++;
        visibleTotal++;
        }
    });
    sec.style.display = secVisible ? '' : 'none';
    });

    empty.style.display = visibleTotal ? 'none' : 'block';
    count.textContent = term || activeFilter !== 'all'
    ? `${visibleTotal} ta natija ko‘rsatilmoqda`
    : `Jami ${visibleTotal} ta class yozuvi`;
}

// Event Listeners
q.addEventListener('input', filter);
document.getElementById('clearBtn').addEventListener('click', () => {
    q.value = '';
    filter();
    q.focus();
});

// Quick search shortcuts (Ctrl+K or /)
function focusSearch() {
    switchPage('home');
    q.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => q.focus(), 120);
}
document.getElementById('quickSearchBtn').addEventListener('click', focusSearch);
document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    focusSearch();
    } else if (e.key === '/' && document.activeElement !== q && document.activeElement.tagName !== 'INPUT') {
    e.preventDefault();
    focusSearch();
    } else if (e.key === 'Escape') {
    if (quizModal.classList.contains('open')) quizModal.classList.remove('open');
    }
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    filter();
    });
});

// Reset learned progress
document.getElementById('resetProgressBtn').addEventListener('click', () => {
    if (learnedSet.size === 0) {
    notify('Hali belgilangan classlar yo‘q');
    return;
    }
    learnedSet.clear();
    allItems.forEach(item => {
    item.classList.remove('learned');
    const btn = item.querySelector('.check-btn');
    if (btn) btn.classList.remove('done');
    });
    saveProgress();
    updateStats();
    filter();
    notify('O‘rganish natijalari tozalandi');
});

// Theme toggle with localStorage
const themeBtn = document.getElementById('themeBtn');
function applyTheme(dark) {
    document.body.classList.toggle('dark', dark);
    themeBtn.textContent = dark ? '☀' : '☾';
}
try {
    applyTheme(localStorage.getItem(THEME_KEY) === 'dark');
} catch (e) {}

themeBtn.addEventListener('click', () => {
    const dark = !document.body.classList.contains('dark');
    applyTheme(dark);
    try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch (e) {}
});

// Playground interactions
const range = document.getElementById('progressRange');
const num = document.getElementById('progressNum');
const fill = document.getElementById('progressFill');
range.addEventListener('input', () => {
    num.textContent = range.value + '%';
    fill.style.width = range.value + '%';
});

const demoSw = document.getElementById('demoSwitch');
const switchState = document.getElementById('switchState');
demoSw.addEventListener('click', () => {
    const on = demoSw.classList.toggle('on');
    demoSw.setAttribute('aria-checked', String(on));
    switchState.textContent = on ? 'Yoqilgan' : 'O‘chirilgan';
});

document.querySelectorAll('.demo .switch').forEach(sw => {
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', String(sw.classList.contains('on')));
    sw.addEventListener('click', () => {
    const on = sw.classList.toggle('on');
    sw.setAttribute('aria-checked', String(on));
    });
});

// Flex / Button Playground Generator
const flexPreview = document.getElementById('flexPreview');
const generatedClasses = document.getElementById('generatedClasses');
let currentJcCls = 'justify-content-start';
let currentBtnVar = 'primary';

function updatePlaygroundCode() {
    const btnCls = currentBtnVar === 'outline' ? 'btn-outline-primary' : `btn-${currentBtnVar}`;
    generatedClasses.textContent = `d-flex gap-2 ${currentJcCls} | btn ${btnCls}`;
}

document.querySelectorAll('#flexControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#flexControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    flexPreview.style.justifyContent = btn.dataset.jc;
    currentJcCls = btn.dataset.cls;
    updatePlaygroundCode();
    });
});

const variantStyles = {
    primary: { bg: '#0284c7', color: '#fff', border: '0' },
    success: { bg: '#10b981', color: '#fff', border: '0' },
    danger: { bg: '#ef4444', color: '#fff', border: '0' },
    outline: { bg: 'transparent', color: '#0284c7', border: '1.5px solid #0284c7' }
};

document.querySelectorAll('#btnVariantControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#btnVariantControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentBtnVar = btn.dataset.var;
    const st = variantStyles[currentBtnVar];
    document.querySelectorAll('.demo-gen-btn').forEach(b => {
        b.style.background = st.bg;
        b.style.color = st.color;
        b.style.border = st.border;
    });
    updatePlaygroundCode();
    });
});

document.getElementById('copyGeneratedBtn').addEventListener('click', () => {
    copyText(generatedClasses.textContent);
});

// Extended Playground: Avatar, Alert, Chips & Grid
const demoAvatar = document.getElementById('demoAvatar');
const demoAvatarDot = document.getElementById('demoAvatarDot');
const demoAvatarText = document.getElementById('demoAvatarText');
const demoAlert = document.getElementById('demoAlert');
const demoGrid = document.getElementById('demoGrid');
const generatedGridClasses = document.getElementById('generatedGridClasses');

let currentGridCols = '3';
let currentGridGapCls = 'gap-2';
let currentAvatarStatus = 'online';

function updateGridCode() {
    generatedGridClasses.textContent = `row row-cols-${currentGridCols} ${currentGridGapCls} | avatar status-${currentAvatarStatus}`;
}

document.querySelectorAll('#avatarStatusControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#avatarStatusControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentAvatarStatus = btn.dataset.st;
    demoAvatarDot.style.background = btn.dataset.color;
    demoAvatarText.textContent = `● ${btn.dataset.label} — status-${currentAvatarStatus}`;
    updateGridCode();
    });
});

document.querySelectorAll('#avatarSizeControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#avatarSizeControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const s = btn.dataset.size;
    demoAvatar.style.width = s + 'px';
    demoAvatar.style.height = s + 'px';
    demoAvatar.style.fontSize = Math.round(s * 0.34) + 'px';
    });
});

const alertStyles = {
    info: { bg: 'var(--soft)', color: 'var(--soft-text)', border: '#7dd3fc', text: 'ℹ️ Bu ma’lumot beruvchi alert xabari.' },
    success: { bg: 'var(--green-soft)', color: 'var(--green-text)', border: '#6ee7b7', text: '✅ Amal muvaffaqiyatli bajarildi!' },
    warning: { bg: 'var(--amber-soft)', color: 'var(--amber-text)', border: '#fcd34d', text: '⚠️ Diqqat, o‘zgarishlarni saqlang.' },
    danger: { bg: 'var(--red-soft)', color: 'var(--red)', border: '#fca5a5', text: '⛔ Xatolik yuz berdi, qayta urining.' }
};

document.querySelectorAll('#alertControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#alertControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const st = alertStyles[btn.dataset.al];
    demoAlert.style.background = st.bg;
    demoAlert.style.color = st.color;
    demoAlert.style.borderColor = st.border;
    demoAlert.innerHTML = `<span>${st.text}</span>`;
    });
});

document.querySelectorAll('#demoChips .chip-interactive').forEach(chip => {
    chip.addEventListener('click', () => chip.classList.toggle('active'));
});

document.querySelectorAll('#gridColsControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#gridColsControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentGridCols = btn.dataset.cols;
    demoGrid.style.gridTemplateColumns = `repeat(${currentGridCols}, minmax(0, 1fr))`;
    updateGridCode();
    });
});

document.querySelectorAll('#gridGapControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#gridGapControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    demoGrid.style.gap = btn.dataset.gap + 'px';
    currentGridGapCls = btn.dataset.gcls;
    updateGridCode();
    });
});

document.getElementById('copyGridBtn').addEventListener('click', () => {
    copyText(generatedGridClasses.textContent);
});

// Extended Playground: Card & Typography
const demoCardBox = document.getElementById('demoCardBox');
const generatedCardClasses = document.getElementById('generatedCardClasses');
let curRadCls = 'rounded-3';
let curShCls = 'shadow-sm';

function updateCardCode() {
    generatedCardClasses.textContent = `card ${curRadCls} ${curShCls}`;
}

document.querySelectorAll('#cardRadiusControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#cardRadiusControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    demoCardBox.style.borderRadius = btn.dataset.rad;
    curRadCls = btn.dataset.rcls;
    updateCardCode();
    });
});

document.querySelectorAll('#cardShadowControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#cardShadowControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    demoCardBox.style.boxShadow = btn.dataset.sh;
    curShCls = btn.dataset.scls;
    updateCardCode();
    });
});

document.getElementById('copyCardBtn').addEventListener('click', () => {
    copyText(generatedCardClasses.textContent);
});

const demoTypoBox = document.getElementById('demoTypoBox');
const generatedTypoClasses = document.getElementById('generatedTypoClasses');
let curFwCls = 'fw-bold';
let curTtCls = '';

function updateTypoCode() {
    generatedTypoClasses.textContent = [curFwCls, curTtCls].filter(Boolean).join(' ');
}

document.querySelectorAll('#typoWeightControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#typoWeightControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    demoTypoBox.style.fontWeight = btn.dataset.fw;
    curFwCls = btn.dataset.fwcls;
    updateTypoCode();
    });
});

document.querySelectorAll('#typoTransformControls .mini-btn').forEach(btn => {
    btn.addEventListener('click', () => {
    document.querySelectorAll('#typoTransformControls .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    demoTypoBox.style.textTransform = btn.dataset.tt;
    curTtCls = btn.dataset.ttcls;
    updateTypoCode();
    });
});

document.getElementById('copyTypoBtn').addEventListener('click', () => {
    copyText(generatedTypoClasses.textContent);
});

// SPA Page Navigation (kun.uz style)
const homeView = document.getElementById('homeView');
const interactiveView = document.getElementById('interactiveView');
const aboutView = document.getElementById('aboutView');
const playgroundNavBtn = document.getElementById('playgroundBtn');
const aboutNavBtn = document.getElementById('aboutBtn');

function switchPage(page) {
    homeView.classList.toggle('active-view', page === 'home');
    interactiveView.classList.toggle('active-view', page === 'interactive');
    aboutView.classList.toggle('active-view', page === 'about');
    playgroundNavBtn.classList.toggle('nav-active', page === 'interactive');
    aboutNavBtn.classList.toggle('nav-active', page === 'about');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('brandHomeLink').addEventListener('click', e => {
    e.preventDefault();
    switchPage('home');
});
playgroundNavBtn.addEventListener('click', () => switchPage('interactive'));
aboutNavBtn.addEventListener('click', () => switchPage('about'));
document.querySelectorAll('[data-go-home]').forEach(btn => {
    btn.addEventListener('click', () => switchPage('home'));
});

// Interactive Quiz Modal
const quizModal = document.getElementById('quizModal');
const quizQuestionCode = document.getElementById('quizQuestionCode');
const quizOptions = document.getElementById('quizOptions');
const quizScoreText = document.getElementById('quizScoreText');
let quizScore = 0;
let quizTotal = 0;
let quizAnswered = false;

function loadQuizQuestion() {
    if (quizPool.length < 4) return;
    quizAnswered = false;
    const target = quizPool[Math.floor(Math.random() * quizPool.length)];
    const choices = [target];
    while (choices.length < 4) {
    const candidate = quizPool[Math.floor(Math.random() * quizPool.length)];
    if (!choices.some(c => c.meaning === candidate.meaning)) choices.push(candidate);
    }
    choices.sort(() => Math.random() - 0.5);

    quizQuestionCode.textContent = target.code;
    quizOptions.innerHTML = '';
    choices.forEach(choice => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quiz-opt';
    btn.textContent = choice.meaning;
    btn.addEventListener('click', () => {
        if (quizAnswered) return;
        quizAnswered = true;
        quizTotal++;
        const isCorrect = choice.meaning === target.meaning;
        if (isCorrect) {
        quizScore++;
        btn.classList.add('correct');
        } else {
        btn.classList.add('wrong');
        [...quizOptions.children].forEach(el => {
            if (el.textContent === target.meaning) el.classList.add('correct');
        });
        }
        quizScoreText.textContent = `Ball: ${quizScore} / ${quizTotal}`;
        [...quizOptions.children].forEach(el => el.disabled = true);
    });
    quizOptions.appendChild(btn);
    });
}

document.getElementById('quizBtn').addEventListener('click', () => {
    quizModal.classList.add('open');
    loadQuizQuestion();
});
document.getElementById('closeQuizBtn').addEventListener('click', () => quizModal.classList.remove('open'));
document.getElementById('nextQuizBtn').addEventListener('click', loadQuizQuestion);
quizModal.addEventListener('click', e => {
    if (e.target === quizModal) quizModal.classList.remove('open');
});

// Scrollspy for Sidebar
const navLinks = [...document.querySelectorAll('#sideNav .navlink')];
const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
    if (entry.isIntersecting) {
        const id = entry.target.id;
        navLinks.forEach(link => {
        link.classList.toggle('current', link.dataset.target === id);
        });
    }
    });
}, { rootMargin: '-20% 0px -70% 0px' });
sections.forEach(sec => observer.observe(sec));

// Scroll to Top Button (⇧) with circular scroll progress
window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.round((y / docHeight) * 100)) : 0;
    scrollTopBtn.style.setProperty('--scroll-pct', pct);
    if (y > 300) {
    scrollTopBtn.classList.add('visible');
    } else {
    scrollTopBtn.classList.remove('visible');
    }
}, { passive: true });

scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Initial render
updateStats();
filter();