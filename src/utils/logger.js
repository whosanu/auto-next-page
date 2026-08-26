function createLogger(label, background) {
    return (...args) => {
        console.log(
            `%c${label}`,
            `
        color:${background};
        font-weight:600;
        padding:2px 4px;
        border-radius:2px;
        `,
            ...args,
        )
    }
}

console._log = createLogger('[LOG]', '#22c55e')
console._error = createLogger('[ERROR]', '#ef4444')
