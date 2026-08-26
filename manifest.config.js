import { defineManifest } from '@crxjs/vite-plugin'
import pkg from './package.json'

export default defineManifest({
    manifest_version: 3,
    name: pkg.name,
    version: pkg.version,
    icons: {
        48: 'public/logo.png',
    },
    action: {
        default_icon: {
            48: 'public/logo.png',
        },
    },
    content_scripts: [
        {
            js: ['src/content/index.js'],
            matches: ['<all_urls>'],
            exclude_matches: ['<all_urls>'],
        },
    ],
    background: {
        service_worker: 'src/background/main.js',
    },
    options_page: 'src/options/index.html',
    permissions: [
        'contentSettings',
        'background',
        'scripting',
        'tabs',
        'activeTab',
        'userScripts',
        'webNavigation',
        'storage',
    ],
    host_permissions: ['<all_urls>'],
})
