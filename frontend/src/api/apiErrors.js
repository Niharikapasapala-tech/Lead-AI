export function toApiError(error) {
  if (!error || !error.response) {
    return { status: 0, message: 'Cannot reach the server', fields: {} }
  }

  const { status, data } = error.response
  const isObject = data !== null && typeof data === 'object' && !Array.isArray(data)

  const message =
    isObject && typeof data.detail === 'string' && data.detail
      ? data.detail
      : 'Something went wrong'

  const fields = {}
  if (isObject) {
    Object.keys(data).forEach((key) => {
      if (key !== 'detail') fields[key] = data[key]
    })
  }

  return { status, message, fields }
}