import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Register from './Register.jsx'
import { AuthProvider } from '../context/AuthContext.jsx'
import { ToastProvider } from '../context/ToastContext.jsx'
import { LanguageProvider } from '../context/LanguageContext.jsx'

function renderRegister() {
  return render(
    <MemoryRouter>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <Register />
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </MemoryRouter>,
  )
}

describe('registration flow', () => {
  it('requires a valid phone number before requesting an OTP', async () => {
    renderRegister()
    fireEvent.change(screen.getByPlaceholderText('9876543210'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: /send otp/i }))
    expect(await screen.findByText(/valid 10-digit|10 अंकों का सही/i)).toBeInTheDocument()
  })

  it('opens directly in login mode from the login link', () => {
    render(
      <MemoryRouter initialEntries={['/register?mode=login']}>
        <LanguageProvider>
          <ToastProvider>
            <AuthProvider>
              <Register />
            </AuthProvider>
          </ToastProvider>
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText(/login to your account/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Login', exact: true })).toBeInTheDocument()
  })
})
