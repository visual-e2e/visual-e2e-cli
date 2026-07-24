export type BumpFile =
  | string
  | {
      filename: string;
      /** json: package.json / package-lock.json；code: version.js 等 */
      type?: "json" | "code";
    };

export type VetCliConfig = {
  /** 允许执行 release/pub 的分支，默认 ["master"] */
  allowBranch?: string | string[];
  /** 版本 bump 目标文件 */
  bumpFiles?: BumpFile[];
  /** tag 前缀，默认 "v" */
  tagPrefix?: string;
  /** release 分支前缀，默认 "release-v" */
  releasePrefix?: string;
  /** 是否更新 CHANGELOG.md；也可指定文件与 github 仓库 */
  changelog?:
    | boolean
    | {
        file?: string;
        /** 用于 compare 链接，如 visual-e2e/visual-e2e-test */
        githubRepo?: string;
      };
  hooks?: {
    prerelease?: string;
    postrelease?: string;
    prepublish?: string;
    postpublish?: string;
  };
  /** 相对仓库根的 glob，上传到 GitHub Release */
  assets?: string[];
  /**
   * 生成 Release notes 的 shell 命令（stdout 作为 --notes）。
   * 未设置时使用 gh --generate-notes。
   */
  releaseNotes?: string;
  /** commit message，可用 {{version}}，默认 chore(release): bump version to {{version}} */
  commitMessage?: string;
};

export type ResolvedVetCliConfig = {
  root: string;
  allowBranch: string[];
  bumpFiles: Array<{ filename: string; type: "json" | "code" }>;
  tagPrefix: string;
  releasePrefix: string;
  changelog: false | { file: string; githubRepo?: string };
  hooks: {
    prerelease?: string;
    postrelease?: string;
    prepublish?: string;
    postpublish?: string;
  };
  assets: string[];
  releaseNotes?: string;
  commitMessage: string;
};
