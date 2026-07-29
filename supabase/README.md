# Supabase 데이터베이스 설정

1. Supabase Dashboard에서 프로젝트를 엽니다.
2. **SQL Editor**에서 `schema.sql`의 전체 내용을 실행합니다.
3. Table Editor에서 `learning_sessions`, `learning_entries` 테이블이 생성됐는지 확인합니다.
4. 앱에서 학생 기록을 제출한 뒤 `learning_entries`에 행이 추가되는지 확인합니다.

앱은 다음 데이터를 Supabase에 저장합니다.

- `learning_sessions`: 과목별 수업 단원과 활성 상태
- `learning_entries`: 학생 이름, 3줄 요약, 이해도, 제출 시각

Supabase 연결에 실패하면 앱은 브라우저 로컬 저장소를 보조 저장소로 사용합니다.
