// 앱 사용 설명서. 화면 언어에 맞는 문구만 표시하고, 운영 기록이나 계정 데이터를 읽거나 변경하지 않는다.
(function(){
 const topics=[
  {id:'account-privacy',ko:'회원가입 및 계정 관리',en:'Registration and account management',items:[
   ['회원가입','한글·영문 이름과 소속, 이메일, 비밀번호를 입력하고 비밀번호 확인, 만 14세 이상 확인과 개인정보 수집·이용 동의를 완료하세요. 인증 메일의 링크를 열고 로그인하세요. 미리보기에서는 실제 이메일을 발송하지 않습니다.','Registration','Enter your Korean and English names, affiliation, email and password, confirm the password, declare age 14+ and consent to account data collection. Open the verification link and sign in. Preview never sends real email.'],
   ['비밀번호 변경','설정 → 보안 → 비밀번호 변경에서 현재 비밀번호, 새로운 비밀번호, 새 비밀번호 확인을 입력하세요. 새 비밀번호는 8자 이상이며 특수문자를 포함해야 합니다. 미리보기의 테스트 비밀번호는 화면에 안내됩니다.','Change password','In Settings → Security → Change password enter your current password, new password and confirmation. Use at least 8 characters with a special character. The preview screen displays a test password.'],
   ['비밀번호 재설정','로그인 화면의 비밀번호 찾기 또는 설정 → 보안 → 재설정 메일 보내기를 이용하세요. 인증된 재설정 링크를 열면 새 비밀번호와 확인을 입력하는 전용 화면이 표시됩니다. 미리보기에서는 실제 메일 발송 없이 화면을 확인합니다.','Reset password','Use Forgot password or Settings → Security → Send reset email. The verified reset link opens a dedicated form for the new password and confirmation. Preview does not send email.'],
   ['회원탈퇴','설정 → 계정 → 회원탈퇴에서 데이터를 먼저 백업하고 현재 비밀번호를 다시 확인하세요. 원본 삭제는 본섭의 서버 함수가 활성화된 후에만 가능합니다. 미리보기는 실제 데이터를 지우지 않습니다.','Account deletion','In Settings → Account → Delete account, export your records first and reconfirm your current password. Real deletion requires the deployed production function. Preview does not delete records.'] 
  ]},
  {id:'start',ko:'시작하기 및 훈련 입력',en:'Getting started and recording workouts',items:[
   ['홈과 캘린더','홈에서 업데이트 소식과 이달의 대회를 확인하고, 캘린더에서 기존 날짜별 기록을 조회합니다. 모바일에서는 홈 또는 캘린더 우측 상단 프로필 버튼을 이용하세요.','Home and Calendar','Home shows updates and this month’s competitions. Calendar retains the dated training records. On mobile, open Profile using the top-right avatar on Home or Calendar.'],
   ['화면 이동','홈 프로필 옆 세 줄 메뉴에서 설정이나 로그아웃을 선택할 수 있습니다. 모바일과 PC 모두 프로필은 일반 페이지로 열리며 전역 메뉴로 이동합니다. 모바일에서 프로필 수정, 설정, 데이터 보관함의 하위 화면은 왼쪽 가장자리에서 오른쪽으로 스와이프하여 한 단계 돌아갑니다. PC 하위 화면에는 뒤로가기 화살표가 표시됩니다. 모바일 하단 메뉴는 스크롤 방향에 따라 크기가 조절됩니다.','Navigation','Use the menu beside the Home profile photo for Settings or Log out. Profile opens as a normal page on mobile and desktop. Navigate with the global menu. On mobile, swipe right from the left edge to go back one level in profile editing, settings and the archive. Desktop subpages retain back arrows. The mobile navigation changes size with scroll direction.'],
   ['훈련 입력','하단 + 또는 홈에서 날짜를 선택한 뒤 훈련 추가를 누르세요. 날짜, 세션(1~4), 시간대, 종목을 확인하고 훈련 내용을 입력한 뒤 저장하세요. 수면·체중은 선택 사항입니다.','Record a workout','Tap +, or select a date on Home and tap Add Workout. Check the date, session (1–4), time of day and sport, enter your workout, then save. Sleep and body weight are optional.'],
   ['러닝과 스프린트','러닝은 거리와 시간을 입력합니다. 스프린트는 스프린트·템포·플라이·인터벌 중 선택하고 거리와 세트 수를 입력합니다. 각 세트에 기록(초)을 입력하고 훈련 메모에 세션 내용을 남길 수 있습니다. 템포는 60·70·80·90%를 선택하고 플라이는 가속구간과 본구간 거리를 따로 입력합니다. 인터벌은 세트 사이 휴식시간(초, 선택)을 입력합니다.','Running and Sprint','Running records distance and time. Choose Sprint, Tempo, Fly or Interval and enter distance and set count. Enter a time for each set and use the training note for the session. Tempo intensity options are 60, 70, 80 and 90%. Fly has separate acceleration and main section distances. Interval has an optional rest duration between sets.'],
   ['스프린트 운동 추가','거리가 바뀌면 운동 추가를 누르세요. 총 거리는 거리 × 세트 수를 합산합니다. 플라이는 기록한 가속구간과 본구간을 합산하며 인터벌 휴식시간은 거리에 포함하지 않습니다.','Add sprint exercise','Add Exercise creates another block when the distance changes. Total distance is the sum of distance × set count. Fly includes recorded acceleration and main sections. Interval rest is excluded from the distance.'],
   ['클라이밍','볼더링은 루트명·난이도·시도 메모를 입력하세요. 지구력과 리드는 세트별 REP에 루트명·난이도·홀드 갯수와 시도 메모를 입력하고 반복과 세트를 추가합니다.','Climbing','Bouldering records route, grade and attempt notes. Endurance and lead group route, grade, hold count and an individual attempt note into sets and reps.'],
   ['다음 세션 기록','같은 날 기존 훈련이 있으면 다음 비어 있는 세션이 자동 선택됩니다. 저장 후 다음 세션 기록 버튼 또는 PC Cmd/Ctrl + Shift + Enter로 현재 훈련을 저장하고 다음 세션을 시작할 수 있습니다.','Next session','A new entry defaults to the next available session on the selected date. Save & record next session or Cmd/Ctrl + Shift + Enter saves and opens the next session.'],
   ['날짜와 장소','모바일에서 훈련 날짜 또는 홈의 날짜를 누르면 큰 달력에서 선택할 수 있습니다. 훈련 장소의 영문은 자동으로 대문자로 입력됩니다.','Date and location','On mobile, tap the workout date or Home date to open the larger calendar. English letters in training locations are capitalized automatically.'],
   ['DELTA HUB 연동','선수 프로필 연결이 승인되면 프로필 수정에서 공개 사진, 키·몸무게 공개 여부를 설정하고 저장하세요. 대회 기록 가져오기와 새 대회 자동 추가도 여기에서 관리할 수 있습니다.','DELTA HUB connection','Once your athlete link is approved, open Edit Profile to save your public photo and measurement visibility. Manage competition imports and automatic additions there.'],
   ['세션과 메모','하루에 여러 번 훈련하면 세션 번호로 구분하세요. 훈련 메모는 날짜와 세션에 연결되고, 각 운동의 메모는 개별 기록에 연결됩니다.','Sessions and notes','Use separate session numbers for multiple sessions on the same day. Session notes belong to the date and session; individual notes belong to a record.'],
   ['세션 수정','홈 또는 검색에서 세션 수정을 열면 상단에 모든 운동 목록이 표시됩니다. 운동을 선택하면 신규 훈련과 동일한 입력 폼에서 기존 값이 복원됩니다. 운동 오른쪽의 그립(가로선 2개)을 길게 눌러 드래그하면 순서를 바꿀 수 있습니다. ×는 선택 운동을 수정본에서 제거합니다. 수정 완료를 누르면 전체 세션이 저장됩니다. 수정 중 다른 화면으로 이동하거나 앱을 닫으면 수정 전용 초안이 남습니다. 새 훈련을 시작할 때 수정 초안을 삭제할지 확인하며, 원본은 수정 완료 전까지 유지됩니다.','Edit a session','Open Edit Session on Home or Search. Select an exercise from the full exercise list to load it in the normal workout form. Drag the two-line grip on the right of an exercise to reorder it. Use × to remove it from the draft. Save changes to commit the entire session. Leaving or closing the app keeps a separate edit draft. Starting a new workout asks whether to discard that draft. Saved workouts remain unchanged until final save.'],
   ['임시저장','훈련 입력 중 변경한 내용은 이 기기에 자동 임시저장됩니다. 임시저장 버튼으로도 저장할 수 있습니다. 홈의 임시저장 안내에서 이어서 작성하세요. 기존 초안이 있으면 기존 초안을 이어서 작성할지 새 훈련으로 교체할지 선택해야 합니다. 저장한 세션을 수정할 때에는 새 훈련 초안을 덮어쓰지 않습니다. 최종 저장 전에는 훈련 통계에 집계되지 않습니다.','Workout drafts','Changes to a new workout are automatically saved as a draft on this device. You can also save manually. Resume from the draft notice on Home. If a draft already exists, choose to resume it or confirm replacing it with the new workout. Editing a saved session does not overwrite the new workout draft. Drafts are excluded from statistics until final save.'],
  ]},
  {id:'speed',ko:'스피드 클라이밍',en:'Speed climbing',items:[
   ['훈련 유형','풀루트, 파트, 템포런 등 현재 훈련에 맞는 유형을 고르세요. 한 줄의 일반·엑셀·저항 버튼으로 모드를 선택하고 저항은 중량·밴드 버튼 중 하나를 고른 뒤 아래에 부하를 입력하세요. 템포런은 60·70·80% 버튼을 사용하며 기존 65·75% 기록은 유지됩니다.','Training types','Choose the training type that matches your workout, such as full route, part or tempo. Select Normal, Accelerate or Resistance using the three buttons. For resistance, choose Weight or Band and enter the load below. Tempo uses 60/70/80% choices; legacy 65/75% records are retained.'],
   ['통계 PB·SB','통계의 스피드 분석 범위에서 풀루트를 선택하면 Training PB/SB와 Official PB/SB를 한눈에 확인합니다. PB는 역대 최고, SB는 선택한 연도의 최고 기록입니다. 허브에서 가져온 예선·본선도 포함됩니다. 기록 옆 날짜를 누르면 그날로 이동합니다. 경기일이 불분명하면 대회 기간을 표시하고 해당 기간 전체가 선택된 경우에만 집계합니다.','Statistics PB and SB','Select Full route in Speed analysis to view Training PB/SB and Official PB/SB together. PB covers all years and SB covers the selected season. Imported qualification and final results count too. Tap the date to open the calendar. If the race date is unknown, the full event dates appear and must fit within the selected range.'],
   ['시간과 반응속도','풀루트와 템포런은 시도 횟수를, 파트는 세트별 REP 수를 선택하세요. 직접 추가하면 새 시도 또는 새 세트 첫 REP의 기록 칸으로 이동합니다. 총기록은 초 단위입니다. 반응속도 입력에서 18은 0.180초, 184는 0.184초를 의미합니다. 총기록과 유효한 반응속도를 입력하면 순기록(총기록 − 반응속도)이 자동 계산됩니다.','Time and reaction','Choose attempts for Full route and Tempo, or REPs per set for Part. Adding an attempt or set focuses the new time field or the first REP of the set. Enter total time in seconds. In the reaction field, 18 means 0.180 s and 184 means 0.184 s. A valid total time and reaction automatically calculate net time (total minus reaction).'],
   ['스피드 기록 기준','설정 → 데이터 관리 → 스피드 기록 기준에서 적용 시작일과 제외할 총기록을 초 단위로 지정하세요. 기본값은 6초입니다. 시작일부터 다음 기준 전날까지 적용하며 시작일을 비우면 이전 기간의 기본 기준을 바꿉니다. 일반 풀루트 훈련의 기준 이상 기록은 최고·평균, PB·SB 및 순기록 비교에서 제외되며 시도 횟수와 원본은 보존하고 기준 초과 횟수를 따로 표시합니다. 공식 예선·본선에는 적용하지 않습니다.','Speed time threshold','In Settings → Data Management → Speed time threshold, set the effective date and time limit. The default is 6 seconds. Each rule applies until the next rule; leave the date blank to change the baseline. Full-route training times at or above the threshold are excluded from time comparisons, counted separately, and retained in the attempt history. Official qualification and finals results are unaffected.'],
   ['시도 코드','F: 실패 / FS: 부정 출발 / N: 미기록 / S: 완전 성공(미측정). 숫자 대신 해당 코드 버튼을 선택할 수 있습니다.','Attempt codes','F: Failed / FS: False start / N: Untimed / S: Complete success (untimed). Use the relevant code instead of a numeric time.'],
   ['풀루트 시도 메모','시도마다 별도의 실수 위치와 시도 메모를 입력합니다. 추가 시도를 만들더라도 기존 시도의 내용은 해당 카드 안에 유지됩니다. 세션 전체의 내용은 별도의 훈련 메모에 작성하세요.','Full-route attempt notes','Each attempt has its own error locations and attempt note. Adding a new attempt keeps previous entries in their own cards. Use the separate training note for the whole session.'],
   ['파트·슈퍼세트','파트는 구간 옆 REP 칸에 반복 횟수를 입력하거나 REP 추가 버튼으로 시도를 추가하세요. 슈퍼세트는 여러 운동을 한 묶음으로 기록할 때 사용하세요. 추가 구간과 실수 위치는 설정 → 데이터 관리 → 스피드 구간 설정에서 관리할 수 있습니다.','Part training and supersets','For part training, choose a section and enter the repetition count beside it or add reps with the REP button. Use a superset to log multiple exercises together. Manage part sections and error regions in Settings → Data Management → Speed segment settings.']
  ]},
  {id:'weight',ko:'웨이트 및 기타 종목',en:'Weights and other sports',items:[
   ['웨이트 기록','운동명, 메인·보조 구분, 중량, 반복 수 및 세트 수를 입력하세요. EA 옆의 REP를 누르면 초 단위(SEC)로 바뀝니다. SEC 세트는 중량 볼륨과 자동 1RM 산정에서 제외합니다. 필요한 경우 RPE와 1RM 대비 비율을 입력하세요. 세션 전체 메모는 훈련 메모를 사용하세요.','Weight training','Enter the exercise, main/accessory role, weight, reps and sets. Tap REP beside EA to switch to SEC. Timed sets do not count toward weight volume or automatic 1RM. Add RPE and % of 1RM when needed. Use the session training note for notes.'],
   ['EA와 슈퍼세트','EA는 표시된 중량 또는 반복 수가 한쪽 기준임을 뜻합니다. 슈퍼세트로 연속 수행한 종목을 묶을 수 있습니다. 종목을 추가하여 한 세션의 여러 운동을 함께 저장하세요.','EA and supersets','EA indicates that the selected weight or reps are per side. Pair consecutive exercises as a superset, or add exercises to save multiple movements in one session.'],
   ['기록 보기','웨이트 상세 카드에서 각 세트의 중량과 REP을 확인하세요. 분류별 보기와 수행순서별 보기를 전환할 수 있으며 기본 보기는 설정 → 화면 설정에서 변경합니다.','Workout display','Open a weight card to view individual set weights and reps. Switch between grouped and chronological views; change the default in Settings → Appearance.'],
   ['러닝·플라이오·볼더링','종목에 맞는 입력칸에 거리, 시간, 횟수, 높이 등 실제 수행 내용을 기록하세요. 플라이오메트릭은 카드 하나가 1세트이며 세트 추가로 반복합니다. 한쪽 기준으로 입력하는 항목은 중량과 횟수 옆의 EA를 각각 선택하세요. 입력칸은 종목에 따라 달라집니다.','Running, plyometrics and bouldering','Select the sport and enter the applicable measurements, such as distance, time, reps or height. Each plyometrics card is one set. Add a set to record the next set. Select EA separately for weight and reps entered per side. The available fields depend on the sport.']
  ]},
  {id:'home',ko:'캘린더와 훈련 요약',en:'Calendar and workout summaries',items:[
   ['날짜 및 기간 이동','홈 캘린더에서 날짜를 선택하면 해당 날짜의 훈련을 볼 수 있습니다. 일간·주간·월간·연간을 바꾸면 기간 요약도 함께 변경됩니다. PC는 화살표로, 모바일은 달력을 좌우로 밀어 현재 기간 단위로 이동하세요. 오늘의 훈련은 모바일에서 좌우로 밀어 하루씩 이동합니다. 오늘 버튼은 현재 날짜로 돌아갑니다.','Date and period navigation','Select a date on the Home calendar to view its workouts. Switch daily, weekly, monthly or yearly views to change the summary range. On desktop use the arrows; on mobile swipe the calendar to move by the selected period. Swipe today’s workouts to move by one day. Today returns to the current date.'],
   ['상세와 수정','운동 카드를 펼치면 상세 기록을 확인할 수 있습니다. 세션 수정 또는 개별 기록 수정을 이용해 저장한 내용을 변경하세요. 세션 수정에서는 날짜, 세션, 시간대, 장소를 상단에서 한 번에 바꿉니다. 기존 장소가 서로 다르면 입력하지 않을 때 그대로 유지됩니다.','Details and editing','Expand an exercise card for record details. Use Edit Session or edit an individual record to make changes. Change date, session, time of day and venue once at the top of a session. If venues differ, leaving the field unchanged preserves them.'],
   ['선택 삭제','오늘의 훈련, 최근 훈련, 기간별 요약에서 기록 선택을 누른 뒤 필요한 기록이나 묶음을 선택하세요. 전체 선택은 해당 범위·종목에 속한 모든 훈련 기록을 포함합니다. 삭제는 되돌릴 수 없으며 대회 기록 및 독립 세션 메모는 홈 일괄 삭제에서 제외됩니다.','Bulk deletion','Tap Select Records in today’s workouts, recent workouts or a period summary, then select individual records or groups. Select All includes every training record in the current range and sport. Deletion cannot be undone; competition records and independent session notes are excluded from Home bulk deletion.']
  ]},
  {id:'search',ko:'검색 및 통계',en:'Search and statistics',items:[
   ['검색 조건','종목명, 운동명, 날짜, 장소, 메모 또는 시도 코드(F/FS/N/S)로 검색하세요. +로 조건을 연결하면 모든 조건을 만족하는 기록만 표시됩니다. 예: SQUAT + 2026. 검색창 오른쪽 ×를 누르면 입력한 검색어만 한 번에 지워집니다.','Search terms','Search by sport, exercise, date, venue, notes or attempt code (F/FS/N/S). Join terms with + to require every term. Example: SQUAT + 2026. Use × in the search field to clear the query.'],
   ['검색 결과 선택','검색은 20세션씩 표시됩니다. 더 보기를 눌러 추가 결과를 확인하세요. 기록 선택의 전체 선택은 아직 화면에 보이지 않은 검색 결과도 포함하므로 삭제 전 건수를 확인하세요.','Selecting search results','Search displays 20 sessions at a time. Tap Load More for additional results. Select All includes matching results not yet displayed, so check the count before deleting.'],
   ['통계 확인','통계에서 기간과 종목을 선택하여 스피드 시도 기록, 성공률, 실패 정보, 웨이트 중량·볼륨 등을 확인하세요. 입력한 기록을 기준으로 계산됩니다.','View statistics','Choose a period and sport in Statistics to review recorded speed attempts, success rates, error information, weight and volume. Calculations use saved records.']
  ]},
  {id:'competition',ko:'대회 기록',en:'Competition records',items:[
   ['대회 입력','홈에서 날짜를 선택하고 대회 추가로 이동하세요. 대회명, 날짜, 레인 유형 및 필요한 정보를 입력한 뒤 단계별 시도를 기록할 수 있습니다. 시도별 실수 구간과 메모를 저장하며 예선·본선 날짜의 기본값은 선택한 날짜입니다.','Enter a competition','Select a date on Home and choose Add Competition. Enter the competition name, date, lane type and required information, then record the applicable rounds.'],
   ['결과 확인','대회 정보와 저장한 시도는 대회 기록 화면에서 확인합니다. 결과 파일을 가져오는 경우 지원되는 형식을 사용하고 적용된 결과를 확인한 뒤 저장하세요.','Review results','Open the competition record to review saved details and attempts. For imported results, use a supported format and verify the applied results before saving.']
  ]},
  {id:'profile',ko:'프로필과 개인 기록',en:'Profile and personal records',items:[
   ['프로필 수정','생년월일은 YYYY.MM.DD 형식으로 입력하세요. 연동 승인 후 프로필을 저장하면 사진, 만 나이와 출생연도가 허브에 공개됩니다. 키와 몸무게는 공개 여부를 선택할 수 있습니다.','Edit your profile','Enter your birth date as YYYY.MM.DD. After link approval, saving shares your photo, age and birth year. Height and weight are optional.'],
   ['데이터 보관함','프로필 → 데이터 보관함 → 기록 설정 또는 기록 조회에서 스피드 및 웨이트 기록을 관리합니다. PB는 개인 최고기록, SB는 시즌 최고기록입니다. 스피드의 Training과 Official은 훈련 기록과 공식 기록을 구분합니다.','Record archive','Use Profile → View Archive → Set Record or View Record to manage speed and weight records. PB means personal best; SB means season best. Training and Official distinguish training and official speed results.'],
   ['1RM','웨이트는 데이터 보관함에서 운동별 1RM을 관리할 수 있습니다. 기록 조회에서는 확인된 최고 중량의 변화를 확인할 수 있습니다.','One-rep maximum','Manage exercise-specific one-rep maximums in the weight archive. View Record shows changes in verified best weights.']
  ]},
  {id:'data',ko:'데이터 백업 및 동기화',en:'Backup and synchronization',items:[
   ['업데이트 확인','설정 → 앱 정보 → 업데이트 확인에서 현재 버전, 다운로드 및 설치 상태를 확인하세요. 훈련 작성 또는 동기화 중에는 적용을 기다립니다.','Check for updates','Open Settings → About → Check for updates. Installation waits until editing and synchronization finish.'],
   ['훈련장소 즐겨찾기','설정 → 데이터 관리 → 훈련장소 즐겨찾기에서 두 곳까지 저장할 수 있습니다. 훈련 입력 화면의 장소 입력란 아래에 표시된 이름을 누르면 바로 입력됩니다.','Favorite training locations','Save up to two venues under Settings → Data management → Favorite training locations. Tap a shortcut under the workout location field to fill it.'],
   ['일괄 이름 변경','설정 → 데이터 관리에서 훈련 장소와 스피드 부분 구간 이름을 선택해 변경합니다. 저장 전 대상 기록 수를 확인하세요. 임시저장에는 반영되지 않습니다.','Bulk rename','Use Settings → Data Management to rename a training venue or part segment. Confirm the number of affected saved records. Drafts are not modified.'],
   ['일일 신체 기록','홈 캘린더에서 날짜를 고른 뒤 신체 기록 버튼으로 수면 시간·점수, 체중, 피로도, 스트레스를 저장할 수 있습니다.','Daily body records','Choose a date on Home and use Body records to save sleep duration and score, body weight, fatigue and stress independently of training.'],
   ['대회 날짜와 순위','대회 기간 동안 이름을 표시하며 예선일에는 Q#, 본선일에는 #으로 저장된 순위를 표시합니다. 당일 대회는 최종 순위만 표시합니다.','Competition dates and ranks','The calendar shows the event name throughout the date range, Q# on qualification day and # on finals day. A one-day event shows only its final rank.'],
   ['데이터 내보내기','설정 → 데이터 관리 → 데이터 내보내기에서 JSON 백업을 저장하세요. 훈련과 프로필, 수면 기록을 포함하므로 기기 변경이나 큰 변경 전에 백업을 권장합니다.','Export data','Save a JSON backup through Settings → Data Management → Export Data. It includes training, profile and sleep records; back up before changing devices or making major changes.'],
   ['데이터 가져오기','데이터 가져오기는 일반 백업을 복원하면 기존 데이터를 교체합니다. 가져오기 전에 현재 데이터를 백업하세요. 수면 전용 CSV/JSON은 별도 수면 가져오기에서 기존 값 유지 또는 덮어쓰기를 선택할 수 있습니다.','Import data','Restoring a normal backup replaces existing data. Export your current data first. Use the separate sleep CSV/JSON import to keep or overwrite existing sleep values.'],
   ['동기화와 오프라인','정식 서비스에서 온라인 로그인과 동기화를 완료하세요. 오프라인 중 기록은 기기에 저장되고 다시 연결되면 동기화를 시도합니다. 충돌이 표시되면 로컬 데이터를 먼저 내보낸 뒤 해결하세요. 로그인 없는 미리보기는 운영 서버와 동기화되지 않습니다.','Sync and offline','Complete online sign-in and synchronization in the live service. Offline records remain on the device and synchronization is attempted after reconnecting. If a conflict appears, export local data before resolving it. Login-free previews do not sync with the live server.']
  ]}
 ];
 const strings={ko:{search:'설명서 검색',clear:'검색어 지우기',no:'검색 결과가 없습니다.',examples:'예: 스피드, 슈퍼세트, 백업'},en:{search:'Search guide',clear:'Clear search',no:'No matching topics.',examples:'e.g. Speed, superset, backup'}};
 function mount(panel){
  const el=document.createElement('div');el.id='deltaUserGuide';el.setAttribute('translate','no');
  const controls=document.createElement('div');controls.className='guide-search';
  const search=document.createElement('input');search.type='search';search.autocomplete='off';
  const clear=document.createElement('button');clear.type='button';clear.className='secondary-button guide-clear';
  controls.append(search,clear);
  const list=document.createElement('div');list.className='guide-topics card';
  const empty=document.createElement('p');empty.className='guide-empty';empty.setAttribute('role','status');empty.hidden=true;
  el.append(controls,list,empty);panel.append(el);
  const openState=new Set();
  let priorQuery='',lang='';
  function selectedLanguage(){return document.documentElement.lang==='ko'?'ko':'en';}
  function render(){
   for(const d of list.querySelectorAll('details'))if(!priorQuery){if(d.open)openState.add(d.dataset.guideId);else openState.delete(d.dataset.guideId);}
   lang=selectedLanguage();const ko=lang==='ko',labels=strings[lang],q=search.value.trim().toLocaleLowerCase(),headingIndex=ko?0:2,bodyIndex=ko?1:3;
   search.placeholder=labels.examples;search.setAttribute('aria-label',labels.search);clear.textContent=labels.clear;clear.hidden=!search.value;
   list.replaceChildren();let count=0;
   for(const topic of topics){
    const title=topic[lang],matches=topic.items.filter(item=>[title,item[headingIndex],item[bodyIndex]].join(' ').toLocaleLowerCase().includes(q));
    if(!matches.length)continue;count++;
    const d=document.createElement('details');d.className='guide-topic';d.dataset.guideId=topic.id;d.open=!!q||openState.has(topic.id);
    const summary=document.createElement('summary');summary.textContent=title;d.append(summary);
    const content=document.createElement('div');content.className='guide-topic-body';
    for(const item of matches){
     const section=document.createElement('section');const h=document.createElement('h3'),p=document.createElement('p');
     h.textContent=item[headingIndex];p.textContent=item[bodyIndex];section.append(h,p);content.append(section);
    }
    d.append(content);list.append(d);
   }
   list.hidden=count===0;empty.hidden=count!==0;empty.textContent=labels.no;priorQuery=q;
  }
  search.addEventListener('input',render);
  clear.onclick=()=>{search.value='';render();search.focus();};
  new MutationObserver(()=>{if(lang!==selectedLanguage()){search.value='';render();}}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
 }
 window.deltaUserGuide={mount};
})();
