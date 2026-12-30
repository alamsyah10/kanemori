import { loadEnv } from 'vite'
import { driveDefaults } from '../src/settings/driveConfig'

// Run with the same environment as the production build. The default CI build
// exercises manual setup. See README for the hosted fixture.
const env = loadEnv('production', process.cwd())
export const defaults = driveDefaults({
  VITE_GOOGLE_CLIENT_ID: env.VITE_GOOGLE_CLIENT_ID,
  VITE_GOOGLE_PICKER_KEY: env.VITE_GOOGLE_PICKER_KEY,
  VITE_GOOGLE_PROJECT_NUMBER: env.VITE_GOOGLE_PROJECT_NUMBER,
})

export const testClient = defaults.client || '12345-demo.apps.googleusercontent.com'
export const testProject = defaults.project || '12345'
export const testKey = defaults.key || 'demo-key'
