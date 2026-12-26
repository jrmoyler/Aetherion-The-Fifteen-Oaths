Temporary backup of unfinished work, so that losing the build machine cannot lose it. Remove this folder before the pull request is merged.

Each `.bundle` is a git bundle of one part's commits on top of `1c854ba`; nothing in them has been reviewed or merged. To restore one:

    git fetch .wip-backup/<name>.bundle '+refs/heads/*:refs/heads/restored/<name>/*'
