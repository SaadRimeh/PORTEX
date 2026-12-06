# Backup and recovery

`infrastructure/backup/backup.sh [directory]` creates a PostgreSQL custom-format dump, document archive and SHA-256 file. Schedule it with the host scheduler, retain daily/weekly/monthly copies per business policy, copy encrypted backups off-host, and monitor exit status and free space.

For the native Windows installation, double-click `BACKUP.bat` or run `scripts/backup-portex.ps1`. It reads the private local database connection, writes the same three backup artifacts under `backups/`, and does not interrupt the application. Validate a dump non-destructively with `scripts/verify-backup-restore.ps1 -BackupPath backups/portex-<timestamp>.dump`; the verifier restores into a uniquely named temporary database, checks user/container/invoice counts, and removes only that temporary database.

Restore into a separate test environment regularly. Verify checksums, run `CONFIRM_PORTEX_RESTORE=YES infrastructure/backup/restore.sh backup.dump`, verify migrations and row counts, sign in, open container histories, compare invoice totals and run smoke tests. Document the test date and operator.

Suggested demonstration objectives: RPO 24 hours for nightly backups and RTO 4 hours for a trained operator on available hardware. These are targets, not verified guarantees. The single-server design cannot continue through host failure; future HA needs PostgreSQL replication/PITR, redundant Redis, shared documents, multiple API instances and tested failover.
