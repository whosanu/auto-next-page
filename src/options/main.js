import { userConfig } from '@/configs/user-config'
import './styles.css'
import Alpine from '@alpinejs/csp'

window.Alpine = Alpine

const profiles = await userConfig.profile.get()

Alpine.data('data', () => ({
    profiles,
}))

Alpine.start()
