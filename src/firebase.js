import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// ============================================================================
// CẤU HÌNH FIREBASE FIRESTORE
// Thay thế các giá trị placeholder dưới đây bằng cấu hình Project Firebase của bạn
// (Lấy tại: Firebase Console -> Project Settings -> Your apps -> Web app)
// ============================================================================
const firebaseConfig = {
  apiKey: 'AIzaSyB9YbMwIpeVoyoGVWhL2zMDInP50NstvnM',
  authDomain: 'tam-thu-vocab.firebaseapp.com',
  projectId: 'tam-thu-vocab',
  storageBucket: 'tam-thu-vocab.firebasestorage.app',
  messagingSenderId: '860743803539',
  appId: '1:860743803539:web:dd09518836738ce9e4e366',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith('YOUR_') &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.startsWith('YOUR_')
);

let db = null;

if (isFirebaseConfigured) {
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
  } catch (err) {
    console.error('Không thể khởi tạo Firebase, chuyển sang chế độ lưu cục bộ:', err);
    db = null;
  }
}

export { db };
