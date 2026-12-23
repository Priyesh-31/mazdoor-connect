type Schema = Record<string, unknown>
const string = { type: 'string' }
const number = { type: 'number' }
const object = (properties: Record<string, Schema>, required: string[] = []): Schema => ({ type: 'object', properties, required })
const ref = (name: string): Schema => ({ $ref: '#/components/schemas/' + name })
const parameter = (name: string, schema: Schema = string, location = 'path') => ({ name, in: location, required: location === 'path', schema })
const operation = (summary: string, options: { public?: boolean; body?: Schema; parameters?: unknown[]; response?: Schema; created?: boolean; empty?: boolean } = {}) => ({
  summary,
  ...(options.public ? {} : { security: [{ bearerAuth: [] }] }),
  ...(options.parameters ? { parameters: options.parameters } : {}),
  ...(options.body ? { requestBody: { required: true, content: { 'application/json': { schema: options.body } } } } : {}),
  responses: {
    [options.empty ? '204' : options.created ? '201' : '200']: { description: 'Success', ...(options.empty ? {} : { content: { 'application/json': { schema: options.response || { type: 'object' } } } }) },
    ...Object.fromEntries([400,401,403,404,409,429,500,503].map(code => [code, { description: ({400:'Invalid input',401:'Authentication required',403:'Forbidden or blocked',404:'Not found',409:'Conflict or invalid transition',429:'Rate limited',500:'Internal error',503:'Database unavailable'} as Record<number,string>)[code], content: { 'application/json': { schema: ref('Error') } } }])),
  },
})
const credentials = { phone: { type: 'string', example: '+919876543210' }, otp: { type: 'string', pattern: '^[0-9]{6,8}$' } }
const profile = {
  category: string, location: string, bio: { type: 'string', maxLength: 500 },
  dailyRate: { type: 'integer', minimum: 100, maximum: 10000 }, experience: { type: 'integer', minimum: 0, maximum: 60 },
  available: { type: 'boolean' }, latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 },
}
const openapi = {
  openapi: '3.0.3',
  info: { title: 'MazdoorConnect API', version: '1.1.0', description: 'Phone OTP authentication, ranked worker discovery, bookings, reviews, notifications and moderation. Socket.IO uses handshake.auth.token; chat is ephemeral. Blocks deny interactions in both directions.' },
  servers: [{ url: '/api' }],
  paths: {
    '/health': { servers: [{ url: '/' }], get: operation('Process liveness; does not verify dependencies', { public: true }) },
    '/ready': { servers: [{ url: '/' }], get: {
      summary: 'Readiness: checks PostgreSQL and configured Redis with a five-second deadline',
      responses: Object.fromEntries([200, 503].map(code => [code, {
        description: code === 200 ? 'Dependencies ready' : 'Dependency unavailable or timed out',
        content: { 'application/json': { schema: object({
          status: { type: 'string', enum: ['ready', 'not_ready'] },
          database: { type: 'string', enum: ['up', 'unavailable'] },
          redis: { type: 'string', enum: ['up', 'unavailable', 'disabled'] },
        }, ['status', 'database', 'redis']) } },
      }])),
    } },
    '/auth/send-otp': { post: operation('Send OTP (5/IP and 3/normalized phone per 10 minutes)', { public: true, body: object({ phone: credentials.phone }, ['phone']) }) },
    '/auth/login': { post: operation('Exchange a single-use OTP for a JWT', { public: true, body: object(credentials, ['phone','otp']), response: ref('Session') }) },
    '/auth/register/customer': { post: operation('Register a customer', { public: true, created: true, body: object({ ...credentials, name: string }, ['phone','otp','name']), response: ref('Session') }) },
    '/auth/register/worker': { post: operation('Register a worker; coordinates must be supplied together', { public: true, created: true, body: object({ ...credentials, name: string, ...profile }, ['phone','otp','name','category','location','dailyRate']), response: ref('Session') }) },
    '/auth/me': { get: operation('Read the authenticated account') },
    '/workers': { get: operation('Search workers; rank by availability, Bayesian rating and distance before pagination', {
      public: true,
      parameters: [
        ...['category','location','search','cursor'].map(name => parameter(name, string, 'query')),
        parameter('available', { type: 'string', enum: ['true','false'] }, 'query'),
        ...['minRate','maxRate','lat','lng','radiusKm'].map(name => parameter(name, number, 'query')),
        parameter('limit', { type: 'integer', minimum: 1, maximum: 50, default: 20 }, 'query'),
      ],
      response: object({ workers: { type: 'array', items: ref('Worker') }, pagination: object({ limit: number, hasMore: { type: 'boolean' }, nextCursor: { type: 'string', nullable: true } }) }),
    }) },
    '/workers/{id}': { get: operation('Read a public worker and the ten latest reviews', { public: true, parameters: [parameter('id')], response: object({ worker: ref('Worker') }) }) },
    '/workers/profile': { patch: operation('Update your worker profile', { body: object(profile) }) },
    '/workers/availability': { patch: operation('Set availability explicitly (safe to retry)', { body: object({ available: { type: 'boolean' } }, ['available']) }) },
    '/jobs': { post: operation('Book an available worker using their User ID', { created: true, body: object({ workerId: string, title: { type: 'string', minLength: 5, maxLength: 200 }, description: string, agreedRate: { type: 'integer', minimum: 1 }, scheduledAt: { type: 'string', format: 'date-time' } }, ['workerId','title']) }) },
    '/jobs/my': { get: operation('List your jobs including submitted reviews') },
    '/jobs/{id}/status': { patch: operation('Assigned worker updates status; repeat updates have no side effects', { parameters: [parameter('id')], body: object({ status: { type: 'string', enum: ['ACCEPTED','IN_PROGRESS','COMPLETED','CANCELLED'] } }, ['status']) }) },
    '/jobs/reviews': { post: operation('Review a completed job once; duplicates return 409', { created: true, body: object({ jobId: string, rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string', maxLength: 500 } }, ['jobId','rating']) }) },
    '/notifications': { get: operation('List your persisted notifications') },
    '/notifications/{id}/read': { patch: operation('Mark your notification as read', { parameters: [parameter('id')] }) },
    '/notifications/read-all': { patch: operation('Mark all your notifications as read') },
    '/safety/reports': { post: operation('Report another account', { created: true, body: object({ userId: string, reason: { type: 'string', minLength: 5, maxLength: 500 } }, ['userId','reason']) }) },
    '/safety/blocks': { get: operation('List accounts you blocked') },
    '/safety/blocks/{userId}': {
      post: operation('Block interactions in both directions', { empty: true, parameters: [parameter('userId')] }),
      delete: operation('Remove your block', { empty: true, parameters: [parameter('userId')] }),
    },
    '/safety/admin/reports': { get: operation('Admin only: list open reports') },
    '/safety/admin/reports/{id}': { patch: operation('Admin only: resolve a report', { parameters: [parameter('id')], body: object({ status: { type: 'string', enum: ['REVIEWED','DISMISSED'] } }, ['status']) }) },
    '/safety/admin/workers': { get: operation('Admin only: first 100 pending verifications') },
    '/safety/admin/workers/{userId}/verification': { patch: operation('Admin only: record completed verification checks', { parameters: [parameter('userId')], body: object({ status: { type: 'string', enum: ['VERIFIED','REJECTED'] } }, ['status']) }) },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: object({ error: string }, ['error']),
      Session: object({ token: string, user: object({ id: string, name: string, role: { type: 'string', enum: ['WORKER','CUSTOMER','ADMIN'] } }) }),
      Worker: object({ ...profile, id: string, name: string, phone: string, ratingAvg: number, reviewCount: { type: 'integer' }, distanceKm: { type: 'number', nullable: true }, rankingScore: number, verificationStatus: { type: 'string', enum: ['PENDING','VERIFIED','REJECTED'] } }),
    },
  },
}
export default openapi

