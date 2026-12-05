variable "region" {
  type    = string
  default = "eu-central-1"
}

variable "app_domain" {
  description = "Ilova domeni (masalan app.legendarygroup.uz) — S3 CORS uchun. DNS yozuvini egasi qo'yadi."
  type        = string
}

variable "github_repo_immutable" {
  description = "OIDC o'zgarmas sub prefiksi (gh api repos/<repo>/actions/oidc/customization/sub)"
  type        = string
  default     = "oktamovsanjarorg@323713931/legendarygroup@1452983205"
}

variable "github_repo" {
  description = "Deploy roli faqat shu repodan (OIDC): owner/repo"
  type        = string
  default     = "oktamovsanjarorg/legendarygroup"
}

variable "instance_type" {
  type    = string
  default = "t4g.small" # 2026-12-06 xarajat qisqartirish (aws-cost.md)
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro" # 2026-12-06 xarajat qisqartirish (aws-cost.md)
}

variable "db_engine_version" {
  description = "PostgreSQL major (RDS shu major'ning standart minor'ini tanlaydi, minor avto-yangilanadi)"
  type        = string
  default     = "18"
}

variable "budget_monthly_usd" {
  description = "Oylik byudjet ogohlantirishi; null — o'rnatilmaydi"
  type        = number
  default     = null
}

variable "budget_email" {
  type    = string
  default = null
}
