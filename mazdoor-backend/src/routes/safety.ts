import { asyncRoute } from '../http.js'
import { Router } from 'express'
import { authenticate, adminOnly } from '../middleware/auth.js'
import {
  blockUser,
  createReport,
  listReports,
  resolveReport,
  unblockUser,
  verifyWorker,
  listBlocks,
  listVerificationQueue,
} from '../controllers/safetyController.js'

const router = Router()
router.use(asyncRoute(authenticate))
router.get('/blocks', asyncRoute(listBlocks))
router.get('/admin/workers', adminOnly, asyncRoute(listVerificationQueue))
router.post('/reports', asyncRoute(createReport))
router.post('/blocks/:userId', asyncRoute(blockUser))
router.delete('/blocks/:userId', asyncRoute(unblockUser))
router.get('/admin/reports', adminOnly, asyncRoute(listReports))
router.patch('/admin/reports/:id', adminOnly, asyncRoute(resolveReport))
router.patch('/admin/workers/:userId/verification', adminOnly, asyncRoute(verifyWorker))

export default router
