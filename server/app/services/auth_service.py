import datetime
import uuid
from typing import Optional
import jwt
from ..config.settings import Settings, TableauSettings


class AuthService:
    def __init__(self, settings: Settings):
        self.settings = settings

    def generate_jwt_token(
        self,
        username: str,
        token_expiry_minutes: int = 1,
        tableau_override: Optional[TableauSettings] = None,
    ) -> str:
        """Tableau用JWTトークンを生成"""
        tableau = tableau_override or self.settings.tableau

        scopes = [
            "tableau:views:embed",
            "tableau:views:embed_authoring",
            "tableau:insights:embed"
        ]

        now = datetime.datetime.now(datetime.timezone.utc)
        exp = now + datetime.timedelta(minutes=token_expiry_minutes)

        payload = {
            "iss": tableau.connected_app_client_id,
            "exp": exp,
            "nbf": now,
            "jti": str(uuid.uuid4()),
            "aud": "tableau",
            "sub": username,
            "scp": scopes,
        }

        token = jwt.encode(
            payload,
            tableau.connected_app_secret_value,
            algorithm="HS256",
            headers={
                "kid": tableau.connected_app_client_secret,
                "iss": tableau.connected_app_client_id,
            },
        )

        return token

    def validate_tableau_credentials(
        self,
        tableau_override: Optional[TableauSettings] = None,
    ) -> bool:
        """Tableau Connected App認証情報の検証"""
        tableau = tableau_override or self.settings.tableau
        return all([
            tableau.connected_app_client_id,
            tableau.connected_app_client_secret,
            tableau.connected_app_secret_value
        ])