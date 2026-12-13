export type LocalRecording = {
  id: string
  interviewId: string
  questionId: string
  blob: Blob
  seconds: number
  createdAt: string
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window))
      return reject(new Error('Recording storage is unavailable in this browser.'))
    const request = indexedDB.open('interprepai-recordings-v1', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('recordings', { keyPath: 'id' })
      store.createIndex('interviewId', 'interviewId')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Recording storage is unavailable.'))
    request.onblocked = () => reject(new Error('Close other INTERPREPAI tabs to enable recording storage.'))
  })
}
export async function saveRecording(recording: LocalRecording) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('recordings', 'readwrite')
      transaction.objectStore('recordings').put({
        id: recording.id,
        interviewId: recording.interviewId,
        questionId: recording.questionId,
        blob: recording.blob,
        seconds: recording.seconds,
        createdAt: recording.createdAt,
      })
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}
export async function getRecordings(interviewId: string): Promise<LocalRecording[]> {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const request = db
        .transaction('recordings')
        .objectStore('recordings')
        .index('interviewId')
        .getAll(interviewId)
      request.onsuccess = () => resolve(request.result as LocalRecording[])
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}
export async function deleteRecordings(interviewId: string, questionId?: string) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('recordings', 'readwrite')
      const store = tx.objectStore('recordings')
      if (questionId) store.delete(`${interviewId}:${questionId}`)
      else {
        const request = store.index('interviewId').getAllKeys(interviewId)
        request.onsuccess = () => request.result.forEach((key) => store.delete(key))
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
export function downloadRecording(recording: LocalRecording) {
  const url = URL.createObjectURL(recording.blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `interprepai-answer-${recording.questionId.slice(0, 8)}.${recording.blob.type.includes('mp4') ? 'mp4' : 'webm'}`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
