import '@/utils/logger'

try {
    await import('./main')
} catch (err) {
    console._error(err)
}
