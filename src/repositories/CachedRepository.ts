import { ICache } from "../interfaces/ICache";
import { ITeamMemberRepository } from "../interfaces/ITeamMemberRepository";
import { TeamMember } from "../models/TeamMember";

export default class CachedRepository implements ITeamMemberRepository {
  private _inFlightRequest: Promise<TeamMember[]> | undefined;

  constructor(
    private readonly _cache: ICache,
    private readonly _teamMemberRepository: ITeamMemberRepository,
    private readonly _key: string,
    private readonly _expiration: number
  ) {}

  async GetTeamMembers(): Promise<TeamMember[]> {
    if (this._cache.Has(this._key)) {
      return this._cache.Read(this._key);
    }

    if (this._inFlightRequest) {
      return this._inFlightRequest;
    }

    this._inFlightRequest = this.FetchAndCacheTeamMembers();
    return this._inFlightRequest;
  }

  private async FetchAndCacheTeamMembers(): Promise<TeamMember[]> {
    try {
      const teamMembers = await this._teamMemberRepository.GetTeamMembers();

      try {
        await this._cache.Create(this._key, teamMembers, this._expiration);
      } catch (error) {
        // The team members are still usable when they can't be cached
        console.error("Failed to cache the team members", error);
      }

      return teamMembers;
    } finally {
      this._inFlightRequest = undefined;
    }
  }
}
