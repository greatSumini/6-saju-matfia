import type { SajuAnalysisFormData } from './dto';

const STORAGE_KEY = 'saju-form-history';
const MAX_HISTORY = 5;

export interface SavedFormData extends SajuAnalysisFormData {
  savedAt: string;
  id: string;
}

/**
 * localStorage에 폼 데이터 저장
 */
export function saveFormData(data: SajuAnalysisFormData): void {
  if (typeof window === 'undefined') return;

  try {
    const history = getFormHistory();
    const newEntry: SavedFormData = {
      ...data,
      savedAt: new Date().toISOString(),
      id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };

    // 최신 항목을 앞에 추가하고 최대 개수 유지
    const updatedHistory = [newEntry, ...history].slice(0, MAX_HISTORY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
  } catch (error) {
    console.error('폼 데이터 저장 실패:', error);
  }
}

/**
 * localStorage에서 저장된 폼 데이터 목록 조회
 */
export function getFormHistory(): SavedFormData[] {
  if (typeof window === 'undefined') return [];

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const history = JSON.parse(stored) as SavedFormData[];
    return Array.isArray(history) ? history : [];
  } catch (error) {
    console.error('폼 데이터 불러오기 실패:', error);
    return [];
  }
}

/**
 * 특정 ID의 폼 데이터 삭제
 */
export function deleteFormData(id: string): void {
  if (typeof window === 'undefined') return;

  try {
    const history = getFormHistory();
    const updatedHistory = history.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
  } catch (error) {
    console.error('폼 데이터 삭제 실패:', error);
  }
}

/**
 * 모든 저장된 폼 데이터 삭제
 */
export function clearFormHistory(): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('폼 데이터 초기화 실패:', error);
  }
}

/**
 * SavedFormData를 SajuAnalysisFormData로 변환
 */
export function toFormData(saved: SavedFormData): SajuAnalysisFormData {
  const { savedAt, id, ...formData } = saved;
  return formData;
}
