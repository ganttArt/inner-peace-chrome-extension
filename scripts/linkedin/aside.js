// LinkedIn Aside Module
(function () {
    const ASIDE_MARKER = 'data-innerpeace-target'
    const ASIDE_MARKER_VALUE = 'linkedin-aside'

    function getAncestor(el, levels) {
        let node = el
        for (let i = 0; i < levels && node; i++) {
            node = node.parentElement
        }
        return node || null
    }

    function findAsideByLinkedInNewsHeading() {
        for (const aside of document.querySelectorAll('aside')) {
            for (const p of aside.querySelectorAll('p')) {
                if (p.textContent?.trim() === 'LinkedIn News') {
                    return aside
                }
            }
        }
        return null
    }

    function findAsideByNewsStoryLink() {
        const link = document.querySelector('aside a[href*="/news/story/"]')
        return link?.closest('aside') || null
    }

    function findAsideByAriaLabel() {
        for (const aside of document.querySelectorAll('aside[aria-label="Aside"]')) {
            if (aside.querySelector('a[href*="/news/story/"]')) {
                return aside
            }
        }
        return null
    }

    function getAsideElement() {
        const legacySelectors = [
            'aside.scaffold-layout__aside[aria-label="LinkedIn News"]',
            '[data-view-name="news-module"]'
        ]

        for (const sel of legacySelectors) {
            const el = document.querySelector(sel)
            if (!el) continue

            if (sel === '[data-view-name="news-module"]') {
                const ancestor = getAncestor(el, 4)
                if (ancestor) return ancestor
                return el
            }

            return el
        }

        return findAsideByAriaLabel() ||
            findAsideByLinkedInNewsHeading() ||
            findAsideByNewsStoryLink()
    }

    function markAside(aside) {
        aside.setAttribute(ASIDE_MARKER, ASIDE_MARKER_VALUE)
    }

    function unmarkAside(aside) {
        aside.removeAttribute(ASIDE_MARKER)
    }

    function toggleAsideVisibility(visible) {
        try {
            if (visible) {
                removeAsideHideStyle()
                const aside = getAsideElement()
                if (aside) {
                    aside.style.display = ''
                    unmarkAside(aside)
                }
            } else {
                // Inject CSS even before the aside mounts so rules apply on first paint
                ensureAsideHideStyle()
                const aside = getAsideElement()
                if (aside) {
                    markAside(aside)
                    aside.style.display = 'none'
                }
            }
        } catch (e) {
            console.error('Error toggling aside visibility:', e)
        }
        try {
            window.LinkedInAside._manualVisible = !!visible
            if (visible && window.LinkedInAside._initialEnforcerTimer) {
                clearInterval(window.LinkedInAside._initialEnforcerTimer)
                window.LinkedInAside._initialEnforcerTimer = null
            }
            if (visible) removeAsideHideStyle()
        } catch (e) {
            console.error('Error setting manual visibility flag for aside:', e)
        }
    }

    const ASIDE_STYLE_ID = 'innerpeace-linkedin-aside-style'
    const ASIDE_HIDE_SELECTORS = [
        'aside.scaffold-layout__aside[aria-label="LinkedIn News"]',
        '[data-view-name="news-module"]',
        'aside[aria-label="Aside"]:has(a[href*="/news/story/"])',
        `[${ASIDE_MARKER}="${ASIDE_MARKER_VALUE}"]`
    ]

    function ensureAsideHideStyle() {
        try {
            if (document.getElementById(ASIDE_STYLE_ID)) return
            const style = document.createElement('style')
            style.id = ASIDE_STYLE_ID
            style.textContent = `${ASIDE_HIDE_SELECTORS.join(', ')} { display: none !important; visibility: hidden !important; opacity: 0 !important; }`
            document.documentElement.appendChild(style)
        } catch (e) {
            console.error('Error applying aside hide stylesheet:', e)
        }
    }

    function removeAsideHideStyle() {
        try {
            const s = document.getElementById(ASIDE_STYLE_ID)
            if (s && s.parentNode) s.parentNode.removeChild(s)
        } catch (e) {
            console.error('Error removing aside hide stylesheet:', e)
        }
    }

    function updateAsideVisibility() {
        try {
            if (!chrome?.runtime?.id) return
        } catch (err) {
            console.error('chrome.runtime unavailable:', err)
            return
        }

        try {
            chrome.storage.sync.get(['linkedin_showAside'], function (result) {
                try {
                    const showAside = typeof result.linkedin_showAside !== 'undefined' ? result.linkedin_showAside : false
                    toggleAsideVisibility(showAside)
                } catch (e) {
                    console.error('Error inside storage callback:', e)
                }
            })
        } catch (error) {
            console.error('Error in updateAsideVisibility:', error)
        }
    }

    function setupAsideObserver() {
        try {
            const observer = new MutationObserver(() => {
                if (getAsideElement()) {
                    updateAsideVisibility()
                }
            })

            const observeTarget = document.body || document.documentElement
            observer.observe(observeTarget, { childList: true, subtree: true })
        } catch (err) {
            console.error('Error setting up LinkedIn aside MutationObserver:', err)
        }
    }

    function immediateAsideCheck() {
        const attempts = [1000, 2000, 3500]
        for (const delay of attempts) {
            setTimeout(() => {
                if (getAsideElement()) {
                    updateAsideVisibility()
                }
            }, delay)
        }
    }

    function periodicAsideCheck() {
        const interval = setInterval(() => {
            try {
                if (!chrome?.runtime?.id) {
                    clearInterval(interval)
                    return
                }
                if (window.location.pathname.startsWith('/feed')) {
                    updateAsideVisibility()
                }
            } catch (err) {
                console.error('Error in LinkedIn aside fallback interval:', err)
                clearInterval(interval)
            }
        }, 1500)
    }

    function startInitialEnforcer() {
        try {
            if (window.LinkedInAside._initialEnforcerTimer) {
                clearInterval(window.LinkedInAside._initialEnforcerTimer)
                window.LinkedInAside._initialEnforcerTimer = null
            }

            if (window.LinkedInAside._manualVisible) return

            const MAX_SECONDS = 15
            let seconds = 0

            window.LinkedInAside._initialEnforcerTimer = setInterval(() => {
                try {
                    seconds += 1
                    if (window.LinkedInAside._manualVisible) {
                        clearInterval(window.LinkedInAside._initialEnforcerTimer)
                        window.LinkedInAside._initialEnforcerTimer = null
                        return
                    }

                    ensureAsideHideStyle()
                    const aside = getAsideElement()
                    if (aside) {
                        markAside(aside)
                        aside.style.display = 'none'
                    }

                    if (seconds >= MAX_SECONDS) {
                        clearInterval(window.LinkedInAside._initialEnforcerTimer)
                        window.LinkedInAside._initialEnforcerTimer = null
                    }
                } catch (err) {
                    console.error('Error in initial aside enforcer:', err)
                    if (window.LinkedInAside._initialEnforcerTimer) {
                        clearInterval(window.LinkedInAside._initialEnforcerTimer)
                        window.LinkedInAside._initialEnforcerTimer = null
                    }
                }
            }, 1000)
        } catch (err) {
            console.error('Could not start initial aside enforcer:', err)
        }
    }

    window.LinkedInAside = {
        toggleAsideVisibility,
        updateAsideVisibility,
        setupAsideObserver,
        immediateAsideCheck,
        periodicAsideCheck,
        startInitialEnforcer
    }
})()
