import { asyncRoute } from '../http.js'
// src/routes/workers.js
import { Router } from 'express'
import {
  getWorkers, getWorkerById, updateProfile, toggleAvailability
} from '../controllers/workersController.js'
import { authenticate, workerOnly } from '../middleware/auth.js'

const router = Router()

// Public — anyone can browse workers
router.get('/', asyncRoute(getWorkers))
router.get('/:id', asyncRoute(getWorkerById))

// Protected — only logged-in workers
router.patch('/profile',      asyncRoute(authenticate), workerOnly, asyncRoute(updateProfile))
router.patch('/availability', asyncRoute(authenticate), workerOnly, asyncRoute(toggleAvailability))

export default router
