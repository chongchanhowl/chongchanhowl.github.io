(function () {
  "use strict";

  function escapeHtml(s) {
    if (!s) return "";
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // ===== 中文避头尾（GB/T 15834-2011《标点符号用法》）=====
  // 行首禁则：句号､逗号､顿号､分号､冒号､问号､叹号及后引号/后括号/后书名号不可置于一行之首
  // 行尾禁则：前引号､前括号､前书名号不可置于一行之末
  // 实现方式：用 white-space:nowrap 的 <span> 把「前一字+行首禁标点」或「行尾禁标点+后一字」强制锁成不可断开的整体。
  // 这比 WORD JOINER（U+2060）更可靠：所有浏览器都一致支持 nowrap，且与 word-break:keep-all / text-align:justify 不冲突。
  // 同时兼容用户手动软换行：标点是 \n 后的第一个字符时（已是新行首）不锁定。
  var KINSOKU_HEAD = "。，、；：！？」』”）】〉》·";  // 行首禁（点号及后引号/后括号/后书名号）
  var KINSOKU_TAIL = "「『“（【〈《";              // 行尾禁（前引号/前括号/前书名号）
  var LOCK_START = "\uE000";                      // Private Use Area 占位符，经 escapeHtml 后再替换为 <span>
  var LOCK_END = "\uE001";
  function lockPunctuation(text) {
    if (!text) return text;
    var out = "";
    var i = 0;
    while (i < text.length) {
      var ch = text[i];
      var next = text[i + 1];
      // 行尾禁则：当前是前引号/前括号/前书名号，且后面紧跟非换行字符 → 锁定「标点+后一字」
      if (KINSOKU_TAIL.indexOf(ch) !== -1 && next && next !== "\n") {
        out += LOCK_START + ch + next + LOCK_END;
        i += 2;
      }
      // 行首禁则：下一个字符是后引号/后括号/后点号，且当前不是换行 → 锁定「前一字+标点」
      else if (next && KINSOKU_HEAD.indexOf(next) !== -1 && ch !== "\n") {
        out += LOCK_START + ch + next + LOCK_END;
        i += 2;
      }
      else {
        out += ch;
        i += 1;
      }
    }
    return out;
  }
  function renderLockedParagraph(text) {
    if (!text) return "";
    var locked = lockPunctuation(text);
    var escaped = escapeHtml(locked);
    escaped = escaped.split(LOCK_START).join('<span style="white-space:nowrap">');
    escaped = escaped.split(LOCK_END).join('</span>');
    return escaped.replace(/\n/g, "<br>");
  }

  // ===== 同步渲染（即时，使用 localStorage / data.js） =====
  function getSyncData() {
    if (typeof Store !== "undefined") return Store.loadSync();
    try {
      var ls = localStorage.getItem("adminData");
      if (ls) return JSON.parse(ls);
    } catch (e) {}
    if (typeof SITE_DATA !== "undefined") return SITE_DATA;
    return null;
  }

  // ===== 动态渲染：Recent Work =====
  function renderRecentWork(data) {
    if (!data || !data.recentWork) return;
    var grid = document.getElementById("recentGrid");
    if (!grid) return;
    // 标题（可后台自定义）
    var titleEl = document.getElementById("recentTitle");
    if (titleEl) titleEl.textContent = data.recentWorkTitle || "recent work";
    grid.innerHTML = data.recentWork.map(function (item) {
      var id = item.id || Store.slugify(item.title);
      var thumb = item.thumbnail || item.image || "";
      return '<a href="project.html?id=' + encodeURIComponent(id) + '" class="recent-item" data-reveal>' +
        '<div class="recent-img" style="background-image:url(\'' + escapeHtml(thumb) + '\')"></div>' +
        '<h3 class="recent-name">' + escapeHtml(item.title || "") + '</h3>' +
        '</a>';
    }).join("");
  }

  // ===== 动态渲染：All Projects =====
  function renderAllWork(data) {
    if (!data || !data.projects) return;
    var descEl = document.getElementById("workDesc");
    if (descEl) {
      var sub = data.workSubtitle || "";
      descEl.textContent = sub;
      descEl.style.display = sub ? "" : "none";
    }
    var grid = document.getElementById("allWorkGrid");
    if (!grid) return;
    grid.innerHTML = data.projects.map(function (item) {
      var id = item.id || Store.slugify(item.title);
      var thumb = item.thumbnail || item.image || "";
      var meta = [];
      if (item.category) meta.push(escapeHtml(item.category));
      if (item.year) meta.push(escapeHtml(item.year));
      return '<a href="project.html?id=' + encodeURIComponent(id) + '" class="work-item" data-project-id="' + escapeHtml(id) + '" data-reveal>' +
        '<div class="work-img" style="background-image:url(\'' + escapeHtml(thumb) + '\')"></div>' +
        '<h3 class="work-name">' + escapeHtml(item.title || "") + '</h3>' +
        '<p class="work-meta">' + meta.join(" \u00b7 ") + '</p>' +
        '</a>';
    }).join("");

    // 恢复定位：从项目详情页返回时滚动到之前点击的项目
    restoreWorkScroll();
  }

  // 返回定位辅助：从 project.html 返回 work.html 时定位到对应项目
  var _scrollRestored = false;
  var _scrollTargetId = null;  // 内存中保存目标 ID，bfcache 恢复时仍可用
  function restoreWorkScroll() {
    if (_scrollRestored) return;
    _scrollRestored = true;
    try {
      _scrollTargetId = sessionStorage.getItem("scrollToProject");
      if (!_scrollTargetId) return;
      sessionStorage.removeItem("scrollToProject");
      doScrollToProject();
    } catch (_) {}
  }
  function doScrollToProject() {
    if (!_scrollTargetId) return;
    requestAnimationFrame(function () {
      var el = document.querySelector('.work-item[data-project-id="' + _scrollTargetId.replace(/"/g, '\\"') + '"]');
      if (el) el.scrollIntoView({ behavior: "instant", block: "center" });
    });
  }
  // bfcache 恢复：history.back() 时浏览器可能从缓存恢复页面，JS 不重新执行
  window.addEventListener("pageshow", function (event) {
    if (event.persisted && _scrollTargetId) {
      setTimeout(doScrollToProject, 0);
    }
  });

  // ===== 动态渲染：Footer =====
  function renderFooter(data) {
    if (!data || !data.footer) return;
    var inner = document.getElementById("footerInner");
    if (!inner) return;
    var year = new Date().getFullYear();
    var leftHtml = '<div class="footer-left">' +
      '<div>&copy; ' + year + ' ' + escapeHtml(data.footer.copyright || "") + '</div>' +
      '<div class="footer-built">' + escapeHtml(data.footer.tagline || "") + '</div>' +
      '</div>';
    var icpHtml = '<span class="footer-icp"><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;">桂ICP备2026017571号-1</a></span>';
    inner.innerHTML = leftHtml + icpHtml;
  }

  // ===== 动态渲染：About 页面 =====
  function renderAbout(data) {
    if (!data || !data.about) return;
    var about = data.about;

    var titleEl = document.getElementById("aboutPageTitle");
    if (titleEl) titleEl.textContent = about.title || "About";

    var portraitEl = document.getElementById("aboutPortrait");
    var columnsEl = document.getElementById("aboutColumns");
    if (portraitEl) {
      if (about.portrait) {
        portraitEl.innerHTML = '<img src="' + escapeHtml(about.portrait) + '" alt="Portrait">';
        portraitEl.style.display = "";
        if (columnsEl) columnsEl.classList.remove("no-portrait");
      } else {
        portraitEl.innerHTML = "";
        portraitEl.style.display = "none";
        if (columnsEl) columnsEl.classList.add("no-portrait");
      }
    }

    var textEl = document.getElementById("aboutText");
    if (textEl) {
      var cn = (about.introCn || []).filter(function (p) { return p && p.trim() !== ""; });
      var en = (about.introEn || []).filter(function (p) { return p && p.trim() !== ""; });
      var extra = (about.bodyExtra || "").trim();
      var skills = (about.skills || []).filter(function (s) { return s && s.trim() !== ""; });

      var html = "";
      if (cn.length) {
        html += '<div class="about-intro about-intro-cn">' +
          cn.map(function (p) { return '<p>' + renderLockedParagraph(p) + '</p>'; }).join("") +
          '</div>';
      }
      if (en.length) {
        html += '<div class="about-intro about-intro-en" lang="en">' +
          en.map(function (p) { return '<p>' + renderLockedParagraph(p) + '</p>'; }).join("") +
          '</div>';
      }
      if (extra) {
        html += '<p class="about-body">' + renderLockedParagraph(extra) + '</p>';
      }
      if (skills.length) {
        html += '<div class="about-skills">' +
          skills.map(function (s) { return '<span>' + escapeHtml(s) + '</span>'; }).join("") +
          '</div>';
      }
      textEl.innerHTML = html;
    }

    var contactEl = document.getElementById("aboutContact");
    if (contactEl && about.contact) {
      var c = about.contact;
      var links = (c.links || []).filter(function (l) { return l && l.label && l.label.trim() !== ""; });
      var ch = "";
      if (c.heading) ch += '<h2 class="section-title contact-heading">' + escapeHtml(c.heading) + '</h2>';
      if (c.lead) ch += '<p class="contact-lead">' + escapeHtml(c.lead).replace(/\n/g, "<br>") + '</p>';
      if (c.email) ch += '<a href="mailto:' + escapeHtml(c.email) + '" class="contact-email">' + escapeHtml(c.email) + '</a>';
      if (links.length) {
        ch += '<div class="contact-links">' +
          links.map(function (l, i) {
            var a = '<a href="' + escapeHtml(l.url || "#") + '">' + escapeHtml(l.label) + '</a>';
            return (i > 0 ? '<span class="dot"></span>' : '') + a;
          }).join("") +
          '</div>';
      }
      contactEl.innerHTML = ch;
    }
  }

  // ===== 项目详情页渲染 =====
  function renderProjectDetail(data) {
    var container = document.getElementById("projectDetail");
    if (!container) return;
    if (!data) {
      container.innerHTML = '<div class="project-not-found"><p>数据加载失败，请稍后重试。</p><a href="work.html" class="back-link">&larr; 返回 Work</a></div>';
      return;
    }
    var params = new URLSearchParams(window.location.search);
    var projectId = params.get("id") || "";
    var project = null;
    if (projectId) {
      project = (data.projects || []).find(function (p) { return p.id === projectId; });
    }

    if (!project) {
      container.innerHTML =
        '<header class="page-header"><h1 class="page-title">Not Found</h1></header>' +
        '<section class="page-body"><p style="color:var(--text-muted);">未找到该项目。</p>' +
        '<p style="margin-top:16px;"><a href="work.html" class="back-link">&larr; 返回 Work</a></p></section>';
      return;
    }

    var meta = [];
    if (project.category) meta.push(escapeHtml(project.category));
    if (project.year) meta.push(escapeHtml(project.year));

    var tags = Array.isArray(project.tags) ? project.tags : (project.tag ? [project.tag] : []);
    var tagHtml = tags.length
      ? '<div class="project-tags">' + tags.map(function (tag) { return '<span class="project-tag">' + escapeHtml(tag) + '</span>'; }).join("") + '</div>'
      : '';

    // ===== 内容区块渲染（支持文字/图片/视频自由穿插）=====
    var bodyHtml = "";
    var blocks = project.contentBlocks;
    // 向后兼容：如果没有 contentBlocks，从旧字段构建
    if (!blocks || !Array.isArray(blocks) || blocks.length === 0) {
      blocks = [];
      if (project.description) blocks.push({ type: "text", text: project.description });
      if (project.videos && project.videos.length) {
        project.videos.forEach(function (v) { blocks.push({ type: "video", videoType: v.type, src: v.src, title: v.title }); });
      }
      if (project.gallery && project.gallery.length) {
        project.gallery.forEach(function (src) { blocks.push({ type: "image", src: src }); });
      }
    }

    blocks.forEach(function (block) {
      if (block.type === "text" && block.text) {
        bodyHtml += '<div class="project-description">' + renderLockedParagraph(block.text) + '</div>';
      } else if (block.type === "image" && block.src) {
        bodyHtml += '<figure class="gallery-figure" data-reveal>' +
          '<img src="' + escapeHtml(block.src) + '" alt="' + escapeHtml(project.title) + '" loading="lazy">' +
          '</figure>';
      } else if (block.type === "video" && block.src) {
        if (block.videoType === "embed") {
          bodyHtml += '<div class="video-embed" data-reveal><iframe src="' + escapeHtml(block.src) + '" title="' + escapeHtml(block.title || "video") + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>';
        } else {
          bodyHtml += '<div class="video-file" data-reveal><video src="' + escapeHtml(block.src) + '" controls playsinline preload="metadata"></video></div>';
        }
      }
    });

    container.innerHTML =
      '<header class="project-header">' +
        tagHtml +
        '<h1 class="project-title">' + escapeHtml(project.title || "") + '</h1>' +
        '<p class="project-meta">' + meta.join(" \u00b7 ") + '</p>' +
      '</header>' +
      '<section class="project-body">' +
        bodyHtml +
        '<a href="javascript:void(0)" onclick="history.back()" class="back-link">&larr; 返回 Work</a>' +
      '</section>';

    // 滚动揭示
    initReveal();
  }

  // ===== 打字机效果 =====
  function initTyping(data) {
    var heroTitle = document.getElementById("heroTitle");
    if (!heroTitle) return;

    var typeText = heroTitle.querySelector(".type-text");
    var lines = (data && data.heroLines && data.heroLines.length > 0)
      ? data.heroLines
      : ["It's more fun", "to be a pirate", "than to join", "the navy."];
    var accentWords = (data && data.accentWords) ? data.accentWords : ["pirate", "navy"];

    var chars = [];
    typeText.innerHTML = "";

    lines.forEach(function (line, lineIdx) {
      var words = line.split(" ");
      words.forEach(function (word, wordIdx) {
        var cleanWord = word.toLowerCase().replace(/[^a-z]/g, "");
        var isAccent = accentWords.indexOf(cleanWord) !== -1;

        if (isAccent) {
          var wrap = document.createElement("span");
          wrap.className = "accent-word";
          for (var i = 0; i < word.length; i++) {
            var ch = document.createElement("span");
            ch.className = "tc";
            ch.textContent = word[i];
            wrap.appendChild(ch);
            chars.push({ el: ch, char: word[i] });
          }
          typeText.appendChild(wrap);
        } else {
          for (var i = 0; i < word.length; i++) {
            var ch = document.createElement("span");
            ch.className = "tc";
            ch.textContent = word[i];
            typeText.appendChild(ch);
            chars.push({ el: ch, char: word[i] });
          }
        }

        if (wordIdx < words.length - 1) {
          var sp = document.createElement("span");
          sp.className = "tc sp";
          sp.innerHTML = "&nbsp;";
          typeText.appendChild(sp);
          chars.push({ el: sp, char: " " });
        }
      });

      if (lineIdx < lines.length - 1) {
        typeText.appendChild(document.createElement("br"));
        chars.push({ el: null, char: "\n" });
      }
    });

    function getDelay(char) {
      if (char === "\n") return 320 + Math.random() * 120;
      if (char === " ") return 90 + Math.random() * 80;
      if (char === "." || char === "," || char === "'" || char === "!") return 180 + Math.random() * 120;
      var base = 42 + Math.random() * 35;
      if (Math.random() < 0.15) base += 40 + Math.random() * 25;
      return base;
    }

    function typeChar(index) {
      if (index >= chars.length) return;
      var item = chars[index];
      if (item.el) item.el.style.opacity = "1";
      var delay = getDelay(item.char);
      setTimeout(function () { typeChar(index + 1); }, delay);
    }

    setTimeout(function () { typeChar(0); }, 1000);
  }

  // ===== 滚动揭示 =====
  function initReveal() {
    var revealEls = document.querySelectorAll("[data-reveal]:not(.revealed)");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry, i) {
          if (entry.isIntersecting) {
            setTimeout(function () { entry.target.classList.add("revealed"); }, i * 80);
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1, rootMargin: "0px 0px -40px 0px" });
      revealEls.forEach(function (el) { io.observe(el); });
    } else {
      revealEls.forEach(function (el) { el.classList.add("revealed"); });
    }
  }

  // ===== 导航与主题 =====
  function initNavAndTheme() {
    var navbar = document.querySelector(".nav");
    var navMenu = document.getElementById("navMenu");
    var navLinks = document.querySelector(".nav-links");
    var heroCursor = document.querySelector(".hero-cursor");

    function onScroll() {
      if (navbar) {
        if (window.scrollY > 8) navbar.classList.add("scrolled");
        else navbar.classList.remove("scrolled");
      }
      if (heroCursor) {
        if (window.scrollY > 80) heroCursor.classList.add("hidden");
        else heroCursor.classList.remove("hidden");
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (navMenu) {
      navMenu.addEventListener("click", function () { navLinks.classList.toggle("open"); });
      document.querySelectorAll(".nav-links a").forEach(function (link) {
        link.addEventListener("click", function () { navLinks.classList.remove("open"); });
      });
    }

    var themeToggle = document.getElementById("themeToggle");
    if (themeToggle) {
      themeToggle.addEventListener("click", function () {
        var current = document.documentElement.getAttribute("data-theme");
        var next = current === "dark" ? "light" : "dark";
        if (next === "dark") {
          document.documentElement.setAttribute("data-theme", "dark");
        } else {
          document.documentElement.removeAttribute("data-theme");
        }
        try { localStorage.setItem("theme", next); } catch (e) {}
      });
    }

    // 点击 Work 项目时记住 ID，返回时自动定位
    document.addEventListener("click", function (e) {
      var link = e.target.closest(".work-item[data-project-id]");
      if (link) {
        try { sessionStorage.setItem("scrollToProject", link.dataset.projectId); } catch (_) {}
      }
    });
  }

  // ===== 主初始化 =====
  // 1. 同步渲染（即时，避免空白闪烁）
  var syncData = getSyncData();
  if (syncData) {
    renderRecentWork(syncData);
    renderAllWork(syncData);
    renderFooter(syncData);
    renderAbout(syncData);
    renderProjectDetail(syncData);
  }

  // 导航和主题初始化（不依赖数据）
  initNavAndTheme();

  // 2. 异步加载（IndexedDB 可能有更新的数据）
  if (typeof Store !== "undefined") {
    Store.load().then(function (asyncData) {
      if (!asyncData) return;

      // 比较是否需要重新渲染（同步数据可能来自 localStorage/data.js，IndexedDB 可能更新）
      var syncStr = syncData ? JSON.stringify(syncData) : "";
      var asyncStr = JSON.stringify(asyncData);

      if (syncStr !== asyncStr) {
        _scrollRestored = false;
        renderAllWork(asyncData);
        renderRecentWork(asyncData);
        renderFooter(asyncData);
        renderAbout(asyncData);
        renderProjectDetail(asyncData);
      }

      // 初始化打字动画（只在主页）
      initTyping(asyncData);

      // 初始化滚动揭示
      initReveal();
    });
  } else {
    // 没有 Store 时，使用同步数据
    initTyping(syncData);
    initReveal();
  }
})();
