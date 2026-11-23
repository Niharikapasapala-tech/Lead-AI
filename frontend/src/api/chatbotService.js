const CHAT_ENDPOINT = '/api/v1/chatbot/chat/'

export async function sendChatMessage(message, conversationHistory = []) {
  let response

  try {
    response = await fetch(CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        conversation_history: conversationHistory,
      }),
    })
  } catch {
    throw new Error('Unable to reach the chatbot service. Check that the backend is running.')
  }

  let body

  try {
    body = await response.json()
  } catch {
    throw new Error('The chatbot service returned an invalid response.')
  }

  if (!response.ok) {
    const detail =
      typeof body?.message === 'string'
        ? body.message
        : typeof body?.detail === 'string'
          ? body.detail
          : `Chat request failed (HTTP ${response.status}).`

    throw new Error(detail)
  }

  const answer = body?.data?.assistant_response

  if (body?.success !== true || typeof answer !== 'string' || !answer.trim()) {
    throw new Error('The chatbot service did not return an answer.')
  }

  return answer.trim()
}
