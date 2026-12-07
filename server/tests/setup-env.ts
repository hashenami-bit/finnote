// Runs in every test worker BEFORE the app is imported, so the app connects to the test database.
import { loadTestEnv } from './test-env.js'

loadTestEnv()
