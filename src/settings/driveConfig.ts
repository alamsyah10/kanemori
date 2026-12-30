// Public build settings take precedence over previously entered browser values.
// Keep each missing setting editable independently, including partial deployments.
export function validClient(value: string) {
  return /^[\w-]+\.apps\.googleusercontent\.com$/.test(value.trim())
}

export function validProject(value: string) {
  return /^\d+$/.test(value.trim())
}

export function driveDefaults(env: {
  VITE_GOOGLE_CLIENT_ID?: string
  VITE_GOOGLE_PROJECT_NUMBER?: string
  VITE_GOOGLE_PICKER_KEY?: string
}) {
  const client = env.VITE_GOOGLE_CLIENT_ID?.trim() || ''
  const project = env.VITE_GOOGLE_PROJECT_NUMBER?.trim() || ''
  return {
    client: validClient(client) ? client : '',
    project: validProject(project) ? project : '',
    key: env.VITE_GOOGLE_PICKER_KEY?.trim() || '',
  }
}
