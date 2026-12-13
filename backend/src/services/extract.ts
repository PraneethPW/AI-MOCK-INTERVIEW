import mammoth from 'mammoth'
import { PDFParse } from 'pdf-parse'
import { HttpError } from '../models.js'
export async function extractResume(file: Express.Multer.File): Promise<string> {
  const ext = file.originalname.toLowerCase().split('.').pop()
  try {
    if (ext === 'pdf') {
      if (!file.buffer.subarray(0, 1024).toString('latin1').includes('%PDF-'))
        throw new HttpError(400, 'This file is not a valid PDF.')
      const parser = new PDFParse({ data: new Uint8Array(file.buffer) })
      try {
        const info = await parser.getInfo()
        if (info.total > 12) throw new HttpError(400, 'Use a resume with 12 pages or fewer.')
        return (await parser.getText()).text
      } finally {
        await parser.destroy()
      }
    }
    if (ext === 'docx') {
      if (file.buffer.subarray(0, 2).toString() !== 'PK')
        throw new HttpError(400, 'This file is not a valid DOCX document.')
      return (await mammoth.extractRawText({ buffer: file.buffer })).value
    }
    if (ext === 'txt') {
      if (file.buffer.includes(0))
        throw new HttpError(400, 'The text file contains binary data. Use UTF-8 text.')
      return file.buffer.toString('utf8')
    }
    throw new HttpError(400, 'Upload a PDF, DOCX, or TXT resume.')
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(
      422,
      'This document could not be read. Try an unlocked PDF, DOCX, or paste the resume text.',
    )
  }
}
