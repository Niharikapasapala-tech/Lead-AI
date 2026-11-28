import api from './apiClient.js'

export async function listConversations() {
  const { data } = await api.get('/api/v1/chatbot/conversations/')
  return data?.data || []
}

export async function createConversation(title = 'New Conversation') {
  const { data } = await api.post('/api/v1/chatbot/conversations/', { title })
  return data?.data
}

export async function getConversation(conversationId) {
  const { data } = await api.get(`/api/v1/chatbot/conversations/${conversationId}/`)
  return data?.data
}

export async function renameConversation(conversationId, title) {
  const { data } = await api.patch(`/api/v1/chatbot/conversations/${conversationId}/`, { title })
  return data?.data
}

export async function deleteConversation(conversationId) {
  const { data } = await api.delete(`/api/v1/chatbot/conversations/${conversationId}/`)
  return data
}

export async function sendChatMessage(message, conversationId = null) {
  const payload = { message }
  if (conversationId) {
    payload.conversation_id = conversationId
  }

  const { data } = await api.post('/api/v1/chatbot/chat/', payload)

  if (data?.success !== true || !data?.data?.assistant_response) {
    throw new Error(data?.message || 'The chatbot service did not return an answer.')
  }

  return data.data
}
