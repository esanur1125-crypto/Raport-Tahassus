import { AppState, Student, JournalEntry, AttendanceDay, SchoolInfo } from '../types';
import { SEED_DATA } from '../data/seedData';
import { normalizeSemester } from './calculations';

const SPREADSHEET_ID_KEY = 'raport_tahassus_spreadsheet_id';

export async function getOrCreateSpreadsheet(accessToken: string): Promise<string> {
  let spreadsheetId = localStorage.getItem(SPREADSHEET_ID_KEY);
  if (spreadsheetId) {
    return spreadsheetId;
  }

  // Create new spreadsheet
  const res = await fetch('https://sheets.googleapis.com/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: {
        title: 'Database Raport Tahassus MI Syuriyah'
      },
      sheets: [
        { properties: { title: 'Informasi Sekolah' } },
        { properties: { title: 'Data Siswa' } },
        { properties: { title: 'Jurnal Harian' } },
        { properties: { title: 'Absensi' } }
      ]
    })
  });

  if (!res.ok) {
    const text = await res.text();
    if (text.includes('<!DOCTYPE html>') || text.includes('<html') || text.includes('Google Sheets API')) {
      throw new Error('Google Sheets API belum diaktifkan di Google Cloud Console. Aktifkan Google Sheets API & Google Drive API di Google Cloud Console (APIs & Services -> Library).');
    }
    throw new Error(`Gagal membuat Google Spreadsheet: ${text}`);
  }

  const data = await res.json();
  spreadsheetId = data.spreadsheetId;
  if (spreadsheetId) {
    localStorage.setItem(SPREADSHEET_ID_KEY, spreadsheetId);
  }
  return spreadsheetId!;
}

export async function exportStateToGoogleSheets(state: AppState, accessToken: string): Promise<string> {
  const spreadsheetId = await getOrCreateSpreadsheet(accessToken);

  const schoolRows = [
    ['Key', 'Value'],
    ['Yayasan', state.school.yayasan],
    ['Nama', state.school.nama],
    ['NSM', state.school.nsm],
    ['NPSN', state.school.npsn],
    ['Alamat', state.school.alamat],
    ['Desa', state.school.desa],
    ['Kecamatan', state.school.kec],
    ['Kabupaten', state.school.kab],
    ['Provinsi', state.school.prov],
    ['Kepala Madrasah', state.school.kepala],
    ['Guru Pengampu', state.school.guru],
    ['Tahun Ajaran', state.school.tahun],
    ['Semester', state.school.semester],
    ['Tanggal Raport', state.school.tanggal]
  ];

  const studentRows = [
    ['Kelas', 'ID', 'Nama Siswa', 'NISN', 'Jenis Kelamin', 'Orang Tua', 'Jilid', 'Hafalan Terakhir', 'Nilai Surat JSON']
  ];
  Object.entries(state.classes || {}).forEach(([cls, students]) => {
    (students || []).forEach((s) => {
      studentRows.push([
        cls,
        s.id,
        s.nama,
        s.nisn || '',
        s.jk,
        s.ortu || '',
        s.jilid || '',
        s.hafalan || '',
        JSON.stringify(s.s || {})
      ]);
    });
  });

  const journalRows = [['ID', 'Student ID', 'Student Nama', 'Class Name', 'Tanggal', 'Tipe', 'Surah / Jilid', 'Ayat / Halaman', 'Nilai', 'Status', 'Catatan', 'Guru']];
  (state.journal || []).forEach((j) => {
    journalRows.push([
      j.id,
      j.studentId,
      j.studentNama,
      j.className,
      j.tanggal,
      j.tipe,
      j.surahOrJilid,
      j.ayatOrHalaman,
      j.nilai !== null ? String(j.nilai) : '',
      j.status,
      j.catatan || '',
      j.guru || ''
    ]);
  });

  const attendanceRows = [['ID', 'Class Name', 'Tanggal', 'Catatan', 'Data Absensi JSON']];
  (state.attendance || []).forEach((a) => {
    attendanceRows.push([
      a.id,
      a.className,
      a.tanggal,
      a.catatan || '',
      JSON.stringify(a.records || {})
    ]);
  });

  const body = {
    valueInputOption: 'USER_ENTERED',
    data: [
      { range: 'Informasi Sekolah!A1', values: schoolRows },
      { range: 'Data Siswa!A1', values: studentRows },
      { range: 'Jurnal Harian!A1', values: journalRows },
      { range: 'Absensi!A1', values: attendanceRows }
    ]
  };

  const res = await fetch(`https://sheets.googleapis.com/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const text = await res.text();
    if (text.includes('<!DOCTYPE html>') || text.includes('<html')) {
      throw new Error('Google Sheets API belum diaktifkan di Google Cloud Console.');
    }
    throw new Error(`Gagal menyinkronkan data ke Google Sheets: ${text}`);
  }

  return spreadsheetId;
}

export async function importStateFromGoogleSheets(accessToken: string): Promise<AppState> {
  const spreadsheetId = localStorage.getItem(SPREADSHEET_ID_KEY);
  if (!spreadsheetId) {
    throw new Error('Belum ada Google Spreadsheet yang terhubung.');
  }

  const res = await fetch(
    `https://sheets.googleapis.com/spreadsheets/${spreadsheetId}/values:batchGet?ranges=Informasi%20Sekolah!A1:B20&ranges=Data%20Siswa!A1:I500&ranges=Jurnal%20Harian!A1:L500&ranges=Absensi!A1:E500`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  );

  if (!res.ok) {
    const text = await res.text();
    if (text.includes('<!DOCTYPE html>') || text.includes('<html')) {
      throw new Error('Google Sheets API belum diaktifkan di Google Cloud Console.');
    }
    throw new Error(`Gagal membaca data dari Google Sheets: ${text}`);
  }

  const data = await res.json();
  const valueRanges = data.valueRanges || [];

  const schoolMap: Record<string, string> = {};
  const schoolValues = valueRanges[0]?.values || [];
  schoolValues.slice(1).forEach(([k, v]: [string, string]) => {
    if (k && v !== undefined) schoolMap[k] = v;
  });

  const school: SchoolInfo = {
    yayasan: schoolMap['Yayasan'] || SEED_DATA.school.yayasan,
    nama: schoolMap['Nama'] || SEED_DATA.school.nama,
    nsm: schoolMap['NSM'] || SEED_DATA.school.nsm,
    npsn: schoolMap['NPSN'] || SEED_DATA.school.npsn,
    alamat: schoolMap['Alamat'] || SEED_DATA.school.alamat,
    desa: schoolMap['Desa'] || SEED_DATA.school.desa,
    kec: schoolMap['Kecamatan'] || SEED_DATA.school.kec,
    kab: schoolMap['Kabupaten'] || SEED_DATA.school.kab,
    prov: schoolMap['Provinsi'] || SEED_DATA.school.prov,
    kepala: schoolMap['Kepala Madrasah'] || SEED_DATA.school.kepala,
    guru: schoolMap['Guru Pengampu'] || SEED_DATA.school.guru,
    tahun: schoolMap['Tahun Ajaran'] || SEED_DATA.school.tahun,
    semester: normalizeSemester(schoolMap['Semester'] || SEED_DATA.school.semester),
    tanggal: schoolMap['Tanggal Raport'] || SEED_DATA.school.tanggal
  };

  const classes: Record<string, Student[]> = { '1': [], '2': [], '3': [], '4': [], '5': [], '6': [] };
  const studentValues = valueRanges[1]?.values || [];
  studentValues.slice(1).forEach(([cls, id, nama, nisn, jk, ortu, jilid, hafalan, scoresJson]: string[]) => {
    if (!cls || !nama) return;
    if (!classes[cls]) classes[cls] = [];
    let parsedScores = {};
    try {
      parsedScores = JSON.parse(scoresJson || '{}');
    } catch {
      parsedScores = {};
    }
    classes[cls].push({
      id: id || `std_${Math.random().toString(36).substr(2, 6)}`,
      nama,
      nisn: nisn || '',
      jk: (jk === 'P' ? 'P' : 'L'),
      ortu: ortu || '',
      jilid: jilid || '',
      hafalan: hafalan || '',
      s: parsedScores
    });
  });

  const journal: JournalEntry[] = [];
  const journalValues = valueRanges[2]?.values || [];
  journalValues.slice(1).forEach(([id, studentId, studentNama, className, tanggal, tipe, surahOrJilid, ayatOrHalaman, nilai, status, catatan, guru]: string[]) => {
    if (!id || !tanggal) return;
    journal.push({
      id,
      studentId: studentId || '',
      studentNama: studentNama || '',
      className: className || '4',
      tanggal,
      tipe: (tipe as any) || 'hafalan',
      surahOrJilid: surahOrJilid || '',
      ayatOrHalaman: ayatOrHalaman || '',
      nilai: nilai ? Number(nilai) : null,
      status: (status as any) || 'Lancar',
      catatan: catatan || '',
      guru: guru || ''
    });
  });

  const attendance: AttendanceDay[] = [];
  const attendanceValues = valueRanges[3]?.values || [];
  attendanceValues.slice(1).forEach(([id, className, tanggal, catatan, recordsJson]: string[]) => {
    if (!id || !tanggal) return;
    let records = {};
    try {
      records = JSON.parse(recordsJson || '{}');
    } catch {
      records = {};
    }
    attendance.push({
      id,
      className: className || '4',
      tanggal,
      records,
      catatan: catatan || ''
    });
  });

  return {
    school,
    classes,
    surah: SEED_DATA.surah,
    journal: journal.length ? journal : SEED_DATA.journal,
    attendance: attendance.length ? attendance : SEED_DATA.attendance,
    targets: SEED_DATA.targets
  };
}
