import styles from './styles.css?raw'

export const userConfig = {
    profile: {
        ...define('profile', () => [defaultProfile]),
        async getMatch(url) {
            const results = await this.get()
            return results.find((p) => p.matches.some((glob) => globToRegex(glob).test(url)))
        },
    },
}

export const defaultProfile = {
    id: 1,
    name: 'Google Search',
    matches: ['*://*.google.com.*/search*', '*://*.google.com/search*'],
    js: {
        paginate: paginate.toString(),
        unlisted: `
            const links = document.querySelector('#bres')?.querySelectorAll('a')
            links.forEach((link) => {
                link.target = '_top'
            })
        `,
    },
    /** @type {string} */
    css: styles,
    selector: {
        anchor: '',
        /** @type {{source: string[]; target: string[]}} */
        hide: {
            source: ['#sfooter'],
            target: [
                '[jscontroller="Zby8rf"]',
                '[data-st-cnt="fb"]',
                '#botstuff div[role="navigation"]',
                '#sfcnt + *',
                '.xrOgrb',
                '#footcnt',
                '[data-st-cnt="appbar"]',
            ],
        },
    },
    /** @type {{ source: string[]; target: string[]; selectorType: 'class' | 'id' }[]} */
    formatPainter: [
        {
            source: ['#rcnt'],
            target: ['[data-page-number]', '[data-skeleton]'],
            selectorType: 'id',
        },
        {
            source: ['#center_col'],
            target: ['[data-page-number] :first-child', '[data-skeleton] :first-child'],
            selectorType: 'id',
        },
    ],
    /**
     * Iframe height or Element selector.
     * @type {string}
     */
    height: '',
}

/**
 * @template {string} Key
 * @template {unknown} Init
 * @template {Init extends (...args: never[]) => infer R ? Awaited<R> : Init} T
 * @param {Key} key
 * @param {Init} [init] Default value
 */
function define(key, init) {
    /** @type {(value: T) => Promise<void>} */
    const set = async (value) => {
        await chrome.storage.local.set({
            [key]: value,
        })
    }

    /** @type {() => Promise<T>} */
    const get = async () => {
        const result = await chrome.storage.local.get(key)
        const data = result[key]
        if (data !== undefined) {
            return data
        }
        const initValue = typeof init === 'function' ? await init?.() : init
        if (initValue !== undefined) {
            await set(initValue)
        }
        return initValue
    }

    return {
        set,
        get,
    }
}

function globToRegex(glob) {
    const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
    return new RegExp(`^${escaped}$`)
}

function paginate() {
    const pagination = document.querySelector(
        '#botstuff [role="navigation"] table[role="presentation"]',
    )
    /** @type {[number, string][]} */
    const pages = []
    let current = -1
    if (!pagination) {
        return { current, pages }
    }
    const cells = [...pagination.querySelectorAll('td:not([role="heading"])')]
    for (const cell of cells) {
        const anchor = cell.querySelector('a')
        const textNode =
            [...cell.childNodes].find(
                (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
            ) ??
            [...(anchor?.childNodes ?? [])].find(
                (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
            )

        if (!textNode) {
            continue
        }
        const pageNumber = Number(textNode.textContent.trim())
        if (anchor) {
            pages.push([pageNumber, anchor.href])
        } else {
            current = pageNumber
        }
    }
    return { current, pages }
}
