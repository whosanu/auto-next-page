import { userConfig } from '@/configs/user-config'

console.log('[CRXJS] Hello world from background script!')

chrome.tabs.onUpdated.addListener(async (tabId, _, tab) => {
    const url = tab.url
    if (tab.status !== 'complete' || !url) {
        return
    }
    if (!isHttp(url)) {
        return
    }
    const isMatch = await userConfig.profile.getMatch(url)
    if (!isMatch) {
        console.warn(`${url} is no match`)
        return
    }
    chrome.scripting.executeScript({
        target: {
            tabId,
        },
        world: 'ISOLATED',
        files: ['src/content/index.js-loader.js'],
    })
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const tabId = sender.tab?.id

    if (tabId && message.type === 'executeScript') {
        return !!(async () => {
            const script = message.script.replace(/;(?=[^;]*$)/, '')
            const code = message?.wrap ? `(${script})?.()` : script
            const frameIds = []
            if (message?.url) {
                const id = await getFrameId(tabId, message.url)
                if (id !== undefined && typeof id === 'number') {
                    frameIds.push(id)
                } else {
                    frameIds.push(sender.frameId ?? 0)
                }
            }
            chrome.userScripts
                .execute({
                    target: {
                        tabId,
                        frameIds,
                    },
                    js: [{ code }],
                })
                .then((res) => sendResponse(res[0]?.result))
        })()
    }
})

function isHttp(url) {
    return url.startsWith('http') || url.startsWith('https')
}

async function getFrameId(tabId, url = '') {
    const results = await chrome.webNavigation.getAllFrames({ tabId })
    if (!results) {
        return
    }
    if (url) {
        return results.find((res) => res.url === url)?.frameId
    }
    return results
}
