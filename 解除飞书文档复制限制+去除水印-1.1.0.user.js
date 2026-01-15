// ==UserScript==
// @name         解除飞书文档复制限制+去除水印
// @namespace    https://github.com/
// @version      1.1.0
// @description  移除无复制权限飞书文档的选中、右键、复制限制，同时去除文档水印（静态+动态加载水印）
// @author       Your Name
// @match        https://www.feishu.cn/drive/*
// @match        https://*.feishu.cn/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // 第一步：解除CSS层面的文字选择限制 + 去除水印（核心样式覆盖，高优先级）
    GM_addStyle(`
        // 原有复制解锁样式
        * {
            -webkit-user-select: text !important;
            -moz-user-select: text !important;
            -ms-user-select: text !important;
            user-select: text !important;
            pointer-events: auto !important;
        }
        body, .doc-content, .rich-text-block, .note-content {
            -webkit-user-select: text !important;
            user-select: text !important;
        }
        [unselectable="on"], [data-unselectable="true"] {
            -webkit-user-select: text !important;
            user-select: text !important;
            unselectable: off !important;
        }

        // 新增：水印去除样式（覆盖静态水印+伪元素水印）
        /* 隐藏常见飞书水印元素 */
        .watermark, .fs-watermark, .doc-watermark, .note-watermark,
        [class*="watermark"], [data-watermark], [id*="watermark"] {
            display: none !important;
            visibility: hidden !important;
            opacity: 0 !important;
            z-index: -9999 !important;
        }
        /* 隐藏通过伪元素生成的水印（::before / ::after） */
        *::before, *::after {
            content: none !important;
            background-image: none !important;
        }
        /* 清空可能承载水印的背景图，防止背景水印显示 */
        [style*="background-image"], .doc-container, .note-container {
            background-image: none !important;
            background: transparent !important;
        }
    `);

    // 第二步：解除右键菜单禁用限制
    function unlockContextMenu() {
        document.addEventListener('contextmenu', function(e) {
            e.stopImmediatePropagation();
            e.preventDefault = function() {};
            return true;
        }, true);
    }

    // 第三步：解除复制事件（copy）禁用限制
    function unlockCopyEvent() {
        document.addEventListener('copy', function(e) {
            e.stopImmediatePropagation();
            const selectedText = window.getSelection().toString().trim();
            if (selectedText) {
                e.clipboardData?.setData('text/plain', selectedText);
            }
            return true;
        }, true);
    }

    // 第四步：移除内联事件绑定的限制（如onselectstart、oncopy等）
    function removeInlineRestrictions() {
        const removeInlineEvents = (element) => {
            if (!element) return;
            element.onselectstart = null;
            element.oncopy = null;
            element.oncut = null;
            Array.from(element.children).forEach(removeInlineEvents);
        };

        removeInlineEvents(document.body);
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) {
                        removeInlineEvents(node);
                    }
                });
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['onselectstart', 'oncopy', 'unselectable']
        });
    }

    // 新增：第五步：去除动态加载的水印（兼容飞书异步渲染的水印）
    function removeWatermarks() {
        // 静态移除：立即清除当前页面已存在的所有水印元素
        const removeExistingWatermarks = () => {
            const watermarkSelectors = [
                '.watermark', '.fs-watermark', '.doc-watermark', '.note-watermark',
                '[class*="watermark"]', '[data-watermark]', '[id*="watermark"]',
                'div[style*="opacity: 0.1"]', 'div[style*="background-image: url"]'
            ];
            // 遍历所有水印选择器，批量隐藏/移除水印元素
            watermarkSelectors.forEach(selector => {
                const watermarkElements = document.querySelectorAll(selector);
                watermarkElements.forEach(el => {
                    el.style.display = 'none !important';
                    el.style.visibility = 'hidden !important';
                    el.style.opacity = '0 !important';
                    // 彻底移除顽固水印元素
                    el.remove();
                });
            });
        };

        // 动态监听：监听DOM变化，自动清除后续加载的水印
        const watermarkObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) {
                        const el = node;
                        // 判断新增节点是否为水印节点，若是则直接移除
                        if (el.className.includes('watermark') || el.hasAttribute('data-watermark') ||
                            el.style.backgroundImage || el.style.opacity === '0.1') {
                            el.remove();
                        }
                    }
                });
            });
        });

        // 启动水印相关监听
        watermarkObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'style', 'data-watermark']
        });

        // 立即执行一次静态移除，后续靠动态监听保障
        removeExistingWatermarks();
        // 定时兜底：防止部分延迟加载的水印未被捕获（500ms后再执行一次）
        setTimeout(removeExistingWatermarks, 500);
    }

    // 第六步：初始化所有解锁+去水印功能
    function initUnlock() {
        unlockContextMenu();
        unlockCopyEvent();
        removeInlineRestrictions();
        removeWatermarks(); // 调用新增的去水印功能
        window.onselectstart = function() { return true; };
    }

    // 页面加载完成后初始化
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        initUnlock();
    } else {
        document.addEventListener('DOMContentLoaded', initUnlock);
    }

})();