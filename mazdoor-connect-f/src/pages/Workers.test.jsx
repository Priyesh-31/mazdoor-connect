import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Workers from './Workers.jsx'
import { workersAPI } from '../api/client.js'
vi.mock('../api/client.js', () => ({ USE_BACKEND: true, workersAPI: { getAll: vi.fn() } }))
vi.mock('../context/LanguageContext.jsx', () => ({ useLanguage: () => ({ t: key => key, translateCategory: name => name }) }))
vi.mock('../components/WorkerCard.jsx', () => ({ default: ({ worker }) => <div>{worker.name}</div> }))
vi.mock('../components/ContactModal.jsx', () => ({ default: () => null }))
vi.mock('../components/VoiceSearchButton.jsx', () => ({ default: () => null }))
beforeEach(() => { cleanup(); vi.resetAllMocks() })
describe('worker pagination', () => {
  it('uses nextCursor and retains the previous page', async () => {
    workersAPI.getAll.mockResolvedValueOnce({ workers: [{ id: 'a', name: 'First worker' }], pagination: { hasMore: true, nextCursor: 'cursor-a' } })
      .mockResolvedValueOnce({ workers: [{ id: 'b', name: 'Second worker' }], pagination: { hasMore: false, nextCursor: null } })
    render(<MemoryRouter><Workers /></MemoryRouter>)
    await screen.findByText('First worker')
    fireEvent.click(screen.getByRole('button', { name: 'Load more workers' }))
    await screen.findByText('Second worker')
    expect(screen.getByText('First worker')).toBeInTheDocument()
    expect(workersAPI.getAll).toHaveBeenLastCalledWith({ cursor: 'cursor-a' })
    expect(screen.queryByRole('button', { name: 'Load more workers' })).not.toBeInTheDocument()
  })
  it('shows backend errors and offers a retry', async () => {
    workersAPI.getAll.mockRejectedValue(new Error('Database unavailable.'))
    render(<MemoryRouter><Workers /></MemoryRouter>)
    expect(await screen.findByText('Database unavailable.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument()
  })
})

