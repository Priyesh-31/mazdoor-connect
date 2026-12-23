import { asyncRoute } from '../http.js'
import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationsController.js'

const router = Router()
router.use(asyncRoute(authenticate))
router.get('/', asyncRoute(listNotifications))
router.patch('/read-all', asyncRoute(markAllNotificationsRead))
router.patch('/:id/read', asyncRoute(markNotificationRead))

export default router
