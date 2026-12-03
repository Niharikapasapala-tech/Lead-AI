import api from './apiClient.js'
import { getApiToken } from './apiClient.js'
import { getApiBaseUrl } from './axios.js'

export async function listConversations() {
  const { data } = await api.get('/chatbot/conversations/')
  return data?.data || []
}

export async function createConversation(title = 'New Conversation') {
  const { data } = await api.post('/chatbot/conversations/', { title })
  return data?.data
}

export async function getConversation(conversationId) {
  const { data } = await api.get(`/chatbot/conversations/${conversationId}/`)
  return data?.data
}

export async function renameConversation(conversationId, title) {
  const { data } = await api.patch(`/chatbot/conversations/${conversationId}/`, { title })
  return data?.data
}

export async function deleteConversation(conversationId) {
  const { data } = await api.delete(`/chatbot/conversations/${conversationId}/`)
  return data
}

export async function uploadChatAttachment(file) {
  const formData = new FormData()
  formData.append('file', file)

  const { data } = await api.post('/chatbot/upload/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })

  if (data?.success !== true || !data?.data?.text) {
    throw new Error(data?.message || 'Unable to read the attached file.')
  }

  return data.data
}

export async function sendChatMessage(message, conversationId = null, attachment = null) {
  const payload = { message }
  if (conversationId) {
    payload.conversation_id = conversationId
  }
  if (attachment && attachment.name && attachment.text) {
    payload.attachment_name = attachment.name
    payload.attachment_text = attachment.text
  }

  const { data } = await api.post('/chatbot/chat/', payload)

  if (data?.success !== true || !data?.data?.assistant_response) {
    throw new Error(data?.message || 'The chatbot service did not return an answer.')
  }

  return data.data
}

function parseSseChunk(chunk) {
  let event = 'message'
  const dataLines = []
  for (const line of chunk.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
  }
  if (dataLines.length === 0) return { event: null, data: null }
  try {
    return { event, data: JSON.parse(dataLines.join('\n')) }
  } catch {
    return { event, data: null }
  }
}

export async function streamChatMessage({
  message,
  conversationId = null,
  attachment = null,
  onToken,
  onTool,
  onMeta,
  signal,
}) {
  const token = await getApiToken()
  const payload = { message }
  if (conversationId) payload.conversation_id = conversationId
  if (attachment && attachment.name && attachment.text) {
    payload.attachment_name = attachment.name
    payload.attachment_text = attachment.text
  }

  const resp = await fetch(`${getApiBaseUrl()}/chatbot/chat/stream/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
    signal,
  })

  if (!resp.ok || !resp.body) {
    let msg = 'Unable to generate AI response. Please try again.'
    try {
      const errBody = await resp.json()
      msg = errBody.message || msg
    } catch {
      // ignore body parse errors
    }
    throw new Error(msg)
  }

  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let meta = null
  let full = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop() || ''
    for (const part of parts) {
      const { event, data } = parseSseChunk(part)
      if (!event || !data) continue
      if (event === 'meta') {
        meta = data
        onMeta?.(data)
      } else if (event === 'token') {
        full += data.text || ''
        onToken?.(data.text || '')
      } else if (event === 'tool') {
        onTool?.(data.name)
      } else if (event === 'error') {
        throw new Error(data.message || 'The AI service failed.')
      }
    }
  }

  return { meta, text: full }
}
