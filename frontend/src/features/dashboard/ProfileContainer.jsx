import { useEffect, useState } from 'react'

import { useAuth } from '../../auth/auth-context.js'
import {
  getMyProfile,
  updateMyProfile,
} from '../../api/profileService.js'

import Profile from './Profile.jsx'

function ProfileContainer() {
  const { user, isLoaded, isAuthenticated } = useAuth()

  const [profile, setProfile] = useState(null)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isLoaded || !isAuthenticated) return

    let cancelled = false

    async function loadProfile() {
      setLoading(true)
      setError('')

      try {
        const data = await getMyProfile()

        if (cancelled) return

        setProfile(data)
        setFullName(data.full_name ?? '')
        setPhone(data.phone ?? '')
      } catch (err) {
        if (cancelled) return

        setError(
          err.response?.data?.error ||
          err.message ||
          'Unable to load profile.',
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      cancelled = true
    }
  }, [isLoaded, isAuthenticated])

  async function handleSubmit(event) {
    event.preventDefault()

    setSaving(true)
    setMessage('')
    setError('')

    try {
      const updatedProfile = await updateMyProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
      })

      setProfile(updatedProfile)
      setFullName(updatedProfile.full_name ?? '')
      setPhone(updatedProfile.phone ?? '')

      setMessage('Profile updated successfully.')
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.message ||
        'Unable to update profile.',
      )
    } finally {
      setSaving(false)
    }
  }

  if (!isLoaded) {
    return <p>Loading authentication...</p>
  }

  if (!isAuthenticated) {
    return <p>Please sign in to view your profile.</p>
  }

  return (
    <Profile
      user={user}
      profile={profile}
      fullName={fullName}
      phone={phone}
      loading={loading}
      saving={saving}
      message={message}
      error={error}
      onFullNameChange={setFullName}
      onPhoneChange={setPhone}
      onSubmit={handleSubmit}
    />
  )
}

export default ProfileContainer