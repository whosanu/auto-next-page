import { userConfig } from '@/configs/user-config'
import defaultStyles from '../configs/default-styles.css?raw'

console._log('[CRXJS] Hello world from content script!')

/** @type {import('@/configs/user-config')['defaultProfile']} */
const profile = await userConfig.profile.getMatch(location.href)
console._log(profile)
if (!profile) {
    throw new Error('Can not get the matched profile')
}
const _anchor = profile.selector.anchor
    ? document.querySelector(profile.selector.anchor)
    : document.body
if (!_anchor) {
    throw new Error(`Can not find the anchor element with ${profile.selector.anchor}`)
}

injectStyles('default', defaultStyles)
injectStyles('profile', profile.css)

let loading = true
let observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !loading) {
        loading = true
        render()
    }
})

render()
hideElements(profile.selector.hide.source, document)
runUnlistedScript(location.href)

async function render() {
    const lastPage = document.querySelector('auto-next-page:last-of-type')
    if (!lastPage) {
        _render(location.href)
        return
    }
    const currentUrl = lastPage.querySelector('iframe')?.src
    const num = lastPage.querySelector('[data-page-number]')?.getAttribute('data-page-number')
    if (!currentUrl) {
        throw new Error('Invalid iframe')
    }
    _render(currentUrl).then(() => {
        observer.unobserve(lastPage)
        console._log(`Page ${num} reached`)
        console._log(`Page ${+num + 1} loading`)
    })
}

async function _render(currentUrl) {
    const pagination = await paginate(currentUrl)
    console._log(pagination)
    if (!pagination) {
        console.warn('No pagination')
        return
    }
    const { current, pages } = pagination
    const next = current + 1
    const nextUrl = new Map(pages).get(next)
    if (!nextUrl) {
        console._log('Reached the last page')
        cleanup()
        return
    }

    const page = document.createElement('auto-next-page')
    const pageNumber = document.createElement('div')
    pageNumber.setAttribute('data-page-number', String(next))
    pageNumber.innerHTML = `
        <div>Page ${next}</div>
    `
    page.appendChild(pageNumber)

    const skeleton = document.createElement('div')
    skeleton.setAttribute('data-skeleton', '')
    skeleton.innerHTML = `
        <div>
            <div class="line"></div>
            <div class="line short"></div>
            <div class="line"></div>
        </div>
    `
    page.appendChild(skeleton)

    const iframe = document.createElement('iframe')
    iframe.src = nextUrl
    iframe.height = '100%'
    iframe.style.width = '100%'
    iframe.style.border = 'none'
    iframe.style.visibility = 'hidden'
    iframe.scrolling = 'no'
    page.appendChild(iframe)

    _anchor.appendChild(page)

    iframe.addEventListener(
        'load',
        (e) => {
            if (skeleton) {
                skeleton.style.display = 'none'
            }
            onIframeLoad(e)
        },
        { once: true },
    )

    requestAnimationFrame(() => {
        if (profile.formatPainter) {
            applyFormatPainter(page, profile.formatPainter)
        }
    })
}

function onIframeLoad(e) {
    const iframe = e.target
    const doc = iframe?.contentDocument
    if (!doc) {
        throw new Error('No doc')
    }

    hideElements(profile.selector.hide.target, doc)
    runUnlistedScript(iframe.src)
    iframe.style.height = calculateHeight(profile.height, doc)
    iframe.style.visibility = 'visible'

    const page = iframe.closest('auto-next-page')
    const num = page.querySelector('[data-page-number]')?.getAttribute('data-page-number')
    if (page) {
        observer.observe(page)
        console._log(`Page ${num} inserted`, page)
        loading = false
    }
}

async function paginate(currentUrl) {
    return chrome.runtime.sendMessage({
        type: 'executeScript',
        script: profile.js.paginate,
        wrap: true,
        url: currentUrl,
    })
}

async function runUnlistedScript(currentUrl) {
    await chrome.runtime.sendMessage({
        type: 'executeScript',
        script: profile.js.unlisted,
        url: currentUrl,
    })
}

/**
 * @param {HTMLElement} page
 * @param {{ source: string[]; target: string[]; selectorType: 'class' | 'id' }[]} painters
 */
function applyFormatPainter(page, painters) {
    for (const { source, target, selectorType } of painters) {
        const targets = target.map((t) => page.querySelector(t))

        if (selectorType === 'class') {
            for (const el of targets) {
                el?.classList.add(...source.filter(Boolean))
            }
            continue
        }

        const sources = source.map((s) => document.querySelector(s)).filter(Boolean)
        for (const el of targets) {
            if (!el) continue

            const classNames = sources.flatMap((source) => [...source.classList])

            if (classNames.length) {
                el.classList.add(...classNames)
                continue
            }

            const sourceEl = sources[0]
            if (!sourceEl) continue

            const styles = getComputedStyle(sourceEl)

            for (const property of styles) {
                el.style.setProperty(
                    property,
                    styles.getPropertyValue(property),
                    styles.getPropertyPriority(property),
                )
            }
        }
    }
}

function cleanup() {
    loading = false
    observer.disconnect()
    observer = null
    console._log('cleanup')
}

/**
 * @param {string[]} selectors
 * @param {Document} [doc=document]
 * @returns {number}
 */
function hideElements(selectors, doc = document) {
    return selectors.filter(Boolean).reduce((height, selector) => {
        ;[...doc.querySelectorAll(selector)].forEach((el) => {
            if (el) {
                height += el.offsetHeight
                el.style.display = 'none'
            }
        })
        return height
    }, 0)
}

function calculateHeight(height, doc) {
    const value = height.trim()
    try {
        const el = doc.querySelector(value)
        return `${el.clientHeight}px`
    } catch (_err) {
        const num = Number(value)
        if (Number.isNaN(num)) {
            return value
        }
        const h = num || Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight)
        return `${h}px`
    }
}

/**
 * @param {'default' | 'profile'} scope
 * @param {string} styles
 */
function injectStyles(scope, styles) {
    if (!styles.trim()) {
        return
    }
    const exists = document.head.querySelector(`[data-scope="${scope}"]`)
    if (!exists) {
        const style = document.createElement('style')
        style.setAttribute('data-auto-next-page-css', '')
        style.setAttribute('data-scope', scope)
        style.textContent = styles
        document.head.appendChild(style)
    }
}
