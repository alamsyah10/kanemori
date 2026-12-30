import { expect, it } from 'vitest'
import { driveDefaults } from '../src/settings/driveConfig'

const client = '12345-demo.apps.googleusercontent.com'

it('uses the public build settings after trimming whitespace', () => {
  expect(
    driveDefaults({
      VITE_GOOGLE_CLIENT_ID: ' ' + client + ' ',
      VITE_GOOGLE_PROJECT_NUMBER: ' 12345 ',
      VITE_GOOGLE_PICKER_KEY: ' test-key ',
    }),
  ).toEqual({ client, project: '12345', key: 'test-key' })
})

it('leaves missing settings editable without dropping configured ones', () => {
  expect(
    driveDefaults({ VITE_GOOGLE_CLIENT_ID: client, VITE_GOOGLE_PROJECT_NUMBER: 'project-id' }),
  ).toEqual({ client, project: '', key: '' })
  expect(
    driveDefaults({ VITE_GOOGLE_PICKER_KEY: 'test-key', VITE_GOOGLE_PROJECT_NUMBER: '12345' }),
  ).toEqual({ client: '', project: '12345', key: 'test-key' })
})

it('falls back to manual setup for missing or malformed settings', () => {
  expect(
    driveDefaults({
      VITE_GOOGLE_CLIENT_ID: '.apps.googleusercontent.com',
      VITE_GOOGLE_PICKER_KEY: ' ',
      VITE_GOOGLE_PROJECT_NUMBER: 'abc',
    }),
  ).toEqual({ client: '', project: '', key: '' })
  expect(driveDefaults({})).toEqual({ client: '', project: '', key: '' })
})
