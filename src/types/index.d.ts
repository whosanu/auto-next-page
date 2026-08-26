export declare global {
    interface Console {
        _log: (...args: never[]) => void
        _error: (...args: never[]) => void
    }
}
