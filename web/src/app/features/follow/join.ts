import { AvisosService } from '../../core/reader/avisos.service';
import { AvisosState, joinServer, missingHere, onlyHere, toServer } from '../../core/reader/avisos-rules';
import { FollowService } from '../../core/reader/follow.service';

/**
 * This device takes the private link (after «Confirmar», or an opened /eu link). The server's follows join this browser's list (named
 * from the public files). Only when the device was not linked before are its own follows sent up as well, so a follow removed on one
 * device does not come back from another one's old list. A party goes up only with the political consent (the Worker answers it back
 * in `local` otherwise). Returns the server's state after the join.
 */
export async function joinDevice(avisos: AvisosService, follow: FollowService, token: string, state: AvisosState): Promise<AvisosState> {
  const first = avisos.link()?.token !== token;
  avisos.connect(token);
  const missing = missingHere(follow.follows(), state.follows);
  if (missing.length) follow.replace(joinServer(follow.follows(), state.follows, await avisos.namesNow(missing)));
  if (!first || state.status === 'pending') return state;
  const extra = [...onlyHere(follow.follows(), state.follows)];
  if (!extra.length) return state;
  const add = toServer(follow.follows().filter(f => extra.includes(`${f.kind}:${f.ref}`)));
  const a = await avisos.manage(token, { add });
  return a.status === 200 && a.body ? a.body : state;
}
