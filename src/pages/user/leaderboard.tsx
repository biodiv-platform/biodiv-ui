import UserLeaderboardComponent from "@components/pages/user/leaderboard";
import { LeaderboardFilterProvider } from "@components/pages/user/leaderboard/use-leaderboard-filter";
import { axGetUserLeaderboard } from "@services/esmodule.service";
import { LEADERBOARD_FILTERS } from "@static/leaderboard";
import { getParsedUser } from "@utils/auth";

function UserLeaderboardPage({ initialFilterParams, initialData }) {
  return (
    <LeaderboardFilterProvider filter={initialFilterParams} initialData={initialData}>
      <UserLeaderboardComponent />
    </LeaderboardFilterProvider>
  );
}

UserLeaderboardPage.getInitialProps = async (ctx) => {
  const initialFilterParams = { ...LEADERBOARD_FILTERS, ...ctx.query };
  const user = getParsedUser(ctx);
  let initialData = [];
  try {
    const payload = {
      value: initialFilterParams.module,
      how_many: initialFilterParams.limit,
      time: initialFilterParams.period
    };
    initialData = await axGetUserLeaderboard(payload, user);
  } catch (e) {
    console.error(e);
  }

  return {
    initialFilterParams,
    initialData
  };
};

export default UserLeaderboardPage;
