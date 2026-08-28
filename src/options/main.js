import 'overlayscrollbars/overlayscrollbars.css'
import './styles.css'
import Alpine from '@alpinejs/csp'
import { OverlayScrollbars } from 'overlayscrollbars'
import { userConfig } from '@/configs/user-config'

/**
 * @typedef {Awaited<ReturnType<typeof userConfig.profile.get>>[number] & { isNew?: boolean; matchesHints: string; }} Profile
 */

Object.defineProperty(Object.prototype, 'raw', {
    get: _toRaw,
    configurable: true,
})
window.Alpine = Alpine

Alpine.data('data', () => ({
    /** @type {Profile[]} */
    profiles: [],
    /** @type {Profile} */
    selected: {},
    isModified: false,
    toc: [
        {
            title: 'Name',
        },
        {
            title: 'Anchor Selector',
        },
        {
            title: 'Matches',
        },
        {
            title: 'Hide Selectors Source',
        },
        {
            title: 'Hide Selectors Target',
        },
        {
            title: 'Height',
        },
        {
            title: 'Paginate Script',
        },
        {
            title: 'Unlisted Script',
        },
        {
            title: 'Format Painter',
        },
        {
            title: 'CSS Styles',
        },
    ],
    async init() {
        document.addEventListener('keydown', this._onkKeyboardSave.bind(this), true)
        OverlayScrollbars(document.querySelector('ul'), {
            scrollbars: {
                autoHide: 'leave',
            },
        })
        OverlayScrollbars(document.body, {})
        this.profiles = (await userConfig.profile.get()).map((p) => ({
            ...p,
            matchesHints: `${p.matches.length} matches`,
            // selectorHideSourceString: p.selector.hide.source.join(','),
            // selectorHideTargetString: p.selector.hide.target.join(','),
            formatPainter: p.formatPainter.length
                ? p.formatPainter
                : [
                      {
                          selectorType: '',
                          source: [],
                          target: [],
                      },
                  ],
        }))
        console.log(this.profiles)

        this.selected = this.profiles[this.restoreIndex()]?.raw

        this.$watch('selected', (newValue) => {
            this.whenMatch(({ target, index }) => {
                this.isModified = JSON.stringify(target) !== JSON.stringify(newValue)
                this.scrollIntoView(this.$refs.navUl, index)
            })
            if (newValue) {
                this.storeId(newValue.id)
            }
            if (newValue?.isNew) {
                this.isModified = true
            }
        })
    },
    destroy() {
        document.removeEventListener('keydown', this._onkKeyboardSave.bind(this), true)
    },
    /**
     * Executes the callback with the **matched profile** from the **profiles list**.
     *
     * Finds the profile that has the same id as the selected profile,
     * then provides its raw data and index to the callback.
     * The callback will not be executed if no matching profile is found.
     *
     * @param {(ctx: { target: Profile; index: number; prevIndex: number; }) => void} callback
     */
    whenMatch(callback) {
        const index = this.profiles.findIndex((p) => p.id === this.selected?.id)
        if (index === -1) {
            return
        }
        const target = this.profiles[index]
        if (!target) {
            return
        }
        const _getPrevIndex = () => {
            return (index - 1 + this.profiles.length) % this.profiles.length
        }
        callback({
            target: target?.raw,
            index,
            get prevIndex() {
                return _getPrevIndex.call(this)
            },
        })
    },
    storeId(id) {
        sessionStorage.setItem('__id', id)
    },
    restoreIndex() {
        const storedId = sessionStorage.getItem('__id')
        let index = this.profiles.findIndex((p) => p.id === Number(storedId))
        index = Math.max(0, index)
        return index
    },
    select(id) {
        if (id === this.selected?.id) {
            return 'success'
        }
        if (this.isModified && !this._canSwitchSelected) {
            console.warn('Can not switch selected')
            return 'cancel'
        }
        this.save()
        const find = this.profiles.find((p) => p.id === id)
        if (!find) {
            return 'no_target'
        }
        this.selected = find.raw
        if (this.selected.isNew) {
            this.isModified = true
        }
        return 'success'
    },
    add() {
        const item = {
            id: Date.now(),
            name: 'Untitled Profile',
            matches: [],
            selector: {
                anchor: '',
                hide: {
                    source: [],
                    target: [],
                },
            },
            js: {
                paginate: '',
                unlisted: '',
            },
            css: '',
            formatPainter: [
                {
                    selectorType: '',
                    source: [],
                    target: [],
                },
            ],
            matchesHints: '0 matches',
            isNew: true,
        }
        this.profiles.push(item)
        console.log(this.profiles)
        const res = this.select(item.id)
        if (res === 'cancel') {
            this.profiles.splice(-1, 1)
        }
    },
    scrollIntoView(ref, index, directly = false) {
        requestAnimationFrame(() => {
            let child = directly ? ref.children[index] : ref.firstElementChild.children[index]
            if (child.localName === 'template') {
                child = directly ? ref.children[++index] : ref.firstElementChild.children[++index]
            }
            const input = child.querySelector('input') || child.querySelector('textarea')
            input?.focus()
            child?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
                inline: 'nearest',
                container: 'nearest',
            })
        })
    },
    addFormatPainter() {
        this.selected.formatPainter.push({
            source: [],
            target: [],
            selectorType: 'id',
        })
        requestAnimationFrame(() => {
            window.scrollTo({
                top: document.documentElement.scrollHeight,
                behavior: 'smooth',
            })
        })
    },
    removeFormatPainter(index) {
        this.selected.formatPainter.splice(index, 1)
    },
    save() {
        if (this.selected && this.isModified) {
            this.whenMatch(({ index }) => {
                this.selected.matches = this.stringToArray(this.selected.matches)
                this.selected.selector.hide.source = this.stringToArray(
                    this.selected.selector.hide.source,
                )
                this.selected.selector.hide.target = this.stringToArray(
                    this.selected.selector.hide.target,
                )
                this.selected.formatPainter.forEach((painter) => {
                    painter.source = this.stringToArray(painter.source)
                    painter.target = this.stringToArray(painter.target)
                })
                this.selected.matchesHints = `${this.selected.matches.length} matches`
                delete this.selected?.isNew
                this.profiles[index] = this.selected?.raw
                this._sync()
            })
        }
    },
    stringToArray(target) {
        const newTarget = Array.isArray(target) ? target : target.split(',')
        return [...new Set(newTarget)].filter(Boolean)
    },
    async _sync() {
        const profiles = this.profiles
            .filter((p) => !p.isNew)
            .map((p) => {
                const { matchesHints: _, isNew: __, ..._pure } = p
                return _pure?.raw
            })
        return userConfig.profile.set(profiles?.raw).then(() => {
            this.isModified = false
        })
    },
    discard() {
        this.whenMatch(({ index, prevIndex }) => {
            if (this.selected?.isNew) {
                this.profiles.splice(index, 1)
                this.selected = this.profiles[prevIndex]?.raw
            } else {
                this.selected = this.profiles[index]?.raw
            }
        })
    },
    del() {
        this.whenMatch(({ index, prevIndex }) => {
            this.profiles.splice(index, 1)
            this.selected = this.profiles[prevIndex]?.raw
            this._sync()
        })
    },
    _onkKeyboardSave(e) {
        if (e.ctrlKey && e.key.toLowerCase() === 's') {
            e.preventDefault()
            e.stopPropagation()
            this.save()
        }
    },
    get _canSwitchSelected() {
        return confirm('Unsaved Changes')
    },
}))

Alpine.start()

/**
 * @template {T} T
 * @returns {T}
 */
function _toRaw() {
    if (this === null || typeof this !== 'object') {
        return this
    }
    const raw = Alpine.raw(this)
    if (Array.isArray(raw)) {
        return raw.map((item) => _toRaw.call(item))
    }
    return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, _toRaw.call(value)]))
}
