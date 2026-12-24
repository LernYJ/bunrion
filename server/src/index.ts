import app from './app';
import { seedReports } from './store/memoryReports';

seedReports(); // 시연용 샘플 제보 4건 (테스트에는 들어가지 않음)

const port = process.env.PORT || 3001;

app.listen(port, () => {
  console.log(`bunrion-server listening on port ${port}`);
});
