export function sendData(response, data, status = 200) {
  return response.status(status).json({ success: true, data });
}

export function sendPage(
  response,
  { items, page, pageSize, total },
  status = 200,
) {
  return sendData(
    response,
    { items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    status,
  );
}
