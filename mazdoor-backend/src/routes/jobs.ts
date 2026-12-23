import { asyncRoute } from '../http.js'
// src/routes/jobs.js
import { Router } from 'express'
import {
  createJob, getMyJobs, updateJobStatus, submitReview
} from '../controllers/jobsController.js'
import { authenticate, customerOnly } from '../middleware/auth.js'

const router = Router()

// All job routes require login
router.post('/',               asyncRoute(authenticate), customerOnly, asyncRoute(createJob))
router.get('/my',              asyncRoute(authenticate), asyncRoute(getMyJobs))
router.patch('/:id/status',    asyncRoute(authenticate), asyncRoute(updateJobStatus))
router.post('/reviews',        asyncRoute(authenticate), customerOnly, asyncRoute(submitReview))

export default router
